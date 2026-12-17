import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Mail,
  Send,
  CheckCircle,
  Clock,
  Users,
  Loader2,
  AlertCircle,
  RotateCcw,
  X,
  Percent,
  MailOpen,
  FileCode,
  FileText,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { Pagination } from '@/components/ui/Pagination';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { listPatientsApi, listAppointmentsApi, getUpcomingAppointmentsApi, getPatientByIdApi, extractPatientRecord } from '@/api/api';
import {
  sendTemplateEmailApi,
  sendMediaEmailApi,
  sendEmailReminderApi,
  broadcastEmailApi,
  sendDirectEmailApi,
  listEmailRemindersApi,
  listEmailTemplatesApi,
  type EmailMessage,
  type EmailTemplate,
  type EmailMessageCounts,
  type EmailPaginatedMessages,
  type ListEmailMessagesParams,
} from '@/api/email';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import { useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';
import { SearchableMultiSelect } from '@/components/ui/SearchableMultiSelect';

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

const SETTINGS_KEY = 'nexa.emailReminderSettings';

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  hi: 'Hindi',
  mr: 'Marathi',
};

function languageLabel(code: string) {
  const normalized = code.trim().toLowerCase();
  return LANGUAGE_LABELS[normalized] || code.trim() || 'English';
}

function templateVariableKeys(template: EmailTemplate): string[] {
  const declared = (template.variables || []).map((key) => key.trim()).filter(Boolean);
  if (declared.length > 0) return declared;

  const found = new Set<string>();
  const source = `${template.subject}\n${template.body_html}\n${template.body_text || ''}`;
  for (const match of source.matchAll(/\{([a-zA-Z0-9_]+)\}/g)) {
    found.add(match[1]);
  }
  return Array.from(found);
}

function templatePreview(template: EmailTemplate) {
  const plain = (template.body_text || template.body_html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return plain.length > 180 ? `${plain.slice(0, 177)}...` : plain;
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function unwrapListItems(res: any): any[] {
  const raw = res?.data ?? res;
  if (Array.isArray(raw?.items)) return raw.items;
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw?.data?.items)) return raw.data.items;
  if (Array.isArray(raw?.data)) return raw.data;
  return [];
}

function firstNonEmptyEmail(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value !== 'string') continue;
    const trimmed = value.trim();
    if (trimmed && trimmed.includes('@')) return trimmed;
  }
  return '';
}

function extractPatientEmail(...sources: any[]): string {
  for (const src of sources) {
    if (!src || typeof src !== 'object') continue;
    const found = firstNonEmptyEmail(
      src.email,
      src.Email,
      src.email_address,
      src.patient_email,
      src.contact_email,
      src.user_email,
      src.mail,
      src.user?.email,
      src.contact?.email,
      src.patient?.email,
      src.patient?.email_address,
      src.patient?.patient_email,
      src.patient?.user?.email
    );
    if (found) return found;
  }
  return '';
}

function patientName(patient?: any) {
  if (!patient) return 'Patient';
  return (
    `${patient.first_name || ''} ${patient.last_name || ''}`.trim() ||
    patient.full_name ||
    patient.name ||
    patient.patient_name ||
    'Patient'
  );
}

function appointmentPatientId(appt?: any): string {
  return String(
    appt?.patient_id ??
      appt?.patientId ??
      appt?.patient?.id ??
      appt?.patient?.patient_id ??
      ''
  ).trim();
}

function appointmentPatientName(appt?: any): string {
  return (
    appt?.patient_name ||
    appt?.patient?.full_name ||
    appt?.patient?.name ||
    `${appt?.patient?.first_name || ''} ${appt?.patient?.last_name || ''}`.trim() ||
    ''
  );
}

function normalizePersonName(value?: string) {
  return String(value || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function patientLookupKeys(patient?: any): string[] {
  if (!patient || typeof patient !== 'object') return [];
  return [
    patient.id,
    patient.patient_id,
    patient.patient_code,
    patient.uuid,
    patient.user_id,
  ]
    .map((key) => String(key ?? '').trim())
    .filter(Boolean);
}

function buildPatientIndex(patients: any[]) {
  const byId = new Map<string, any>();
  const byName = new Map<string, any[]>();

  for (const patient of patients) {
    for (const key of patientLookupKeys(patient)) {
      const existing = byId.get(key);
      if (!existing || (!extractPatientEmail(existing) && extractPatientEmail(patient))) {
        byId.set(key, patient);
      }
    }
    const nameKey = normalizePersonName(patientName(patient));
    if (!nameKey || nameKey === 'patient') continue;
    const list = byName.get(nameKey) || [];
    list.push(patient);
    byName.set(nameKey, list);
  }

  return { byId, byName };
}

function findPatientForAppointment(appt: any, index: ReturnType<typeof buildPatientIndex>) {
  const directKeys = [
    appointmentPatientId(appt),
    appt?.patient?.patient_code,
    appt?.patient_code,
  ]
    .map((key) => String(key ?? '').trim())
    .filter(Boolean);

  for (const key of directKeys) {
    const match = index.byId.get(key);
    if (match) return match;
  }

  const nameKey = normalizePersonName(appointmentPatientName(appt));
  const named = nameKey ? index.byName.get(nameKey) : undefined;
  if (named?.length === 1) return named[0];
  if (named && named.length > 1) {
    return named.find((p) => extractPatientEmail(p)) || named[0];
  }
  return undefined;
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

function stripHtml(html?: string | null) {
  if (!html) return '';
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function mapUiStatus(status?: string, deliveries?: EmailMessage['deliveries']): EmailStatus {
  if (deliveries?.some((event) => (event.status || '').toUpperCase() === 'OPENED')) {
    return 'Opened';
  }
  const value = (status || '').toUpperCase();
  if (value === 'DELIVERED') return 'Delivered';
  if (value === 'SENT' || value === 'OPENED') return 'Sent';
  if (value === 'FAILED' || value === 'SKIPPED') return 'Failed';
  if (value === 'PENDING' || value === 'QUEUED') return 'Pending';
  if (value === 'CANCELLED') return 'Cancelled';
  return 'Pending';
}

function unwrapEmailList(
  res: { success?: boolean; data?: EmailPaginatedMessages | EmailMessage[] } | EmailPaginatedMessages | EmailMessage[] | null | undefined
): EmailPaginatedMessages {
  const data = (res as any)?.data ?? res;
  if (Array.isArray(data)) {
    return { items: data, total: data.length, page: 1, size: data.length, pages: 1 };
  }
  return {
    items: data?.items || [],
    total: typeof data?.total === 'number' ? data.total : data?.items?.length || 0,
    page: data?.page || 1,
    size: data?.size || 10,
    pages: data?.pages || 1,
    counts: data?.counts,
  };
}

function formatRate(value: number | string | undefined, fallback: number) {
  if (typeof value === 'string' && value.trim()) {
    return value.includes('%') ? value : `${Math.round(Number(value) || 0)}%`;
  }
  const numeric = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return `${Math.round(numeric)}%`;
}

function mapTypeFilterToSource(typeFilter: string): string | undefined {
  if (typeFilter === 'Appointment') return 'APPOINTMENT';
  if (typeFilter === 'Follow-up') return 'DISCHARGE';
  if (typeFilter === 'Broadcast') return 'CAMPAIGN';
  return undefined;
}

function mapStatusFilterToApi(statusFilter: string): string | undefined {
  if (statusFilter === 'Sent') return 'SENT';
  if (statusFilter === 'Delivered') return 'DELIVERED';
  if (statusFilter === 'Failed') return 'FAILED';
  if (statusFilter === 'Pending') return 'PENDING';
  return undefined;
}

function mapEmailType(msg: EmailMessage) {
  const messageType = (msg.message_type || '').toUpperCase();
  const sourceType = (msg.source_type || '').toUpperCase();
  if (['PDF', 'IMAGE', 'ATTACHMENT'].includes(messageType)) return 'Media';
  if (sourceType === 'CAMPAIGN') return 'Broadcast';
  if (sourceType === 'APPOINTMENT') return 'Appointment';
  if (sourceType === 'DISCHARGE') return 'Follow-up';
  if (messageType === 'TEMPLATE') return 'Appointment';
  return msg.message_type || 'General';
}

function mapMediaType(uiType: string): 'PDF' | 'IMAGE' | 'ATTACHMENT' {
  if (uiType === 'Image') return 'IMAGE';
  if (uiType === 'Document') return 'ATTACHMENT';
  return 'PDF';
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

function mapApiMessage(msg: EmailMessage): EmailReminder {
  return {
    id: msg.id,
    email: msg.recipient_email,
    subject: msg.subject,
    content: msg.body_text || stripHtml(msg.body_html) || msg.failure_reason || '',
    email_type: mapEmailType(msg),
    delivery_status: mapUiStatus(msg.status, msg.deliveries),
    created_at: msg.created_at,
    scheduled_at: msg.sent_at || undefined,
    appointment_label: msg.appointment_id ? `Appointment #${msg.appointment_id}` : undefined,
  };
}

function statusClass(status: EmailStatus) {
  if (status === 'Delivered') return 'bg-green-50 text-green-700';
  if (status === 'Sent') return 'bg-blue-50 text-blue-700';
  if (status === 'Opened') return 'bg-purple-50 text-purple-700';
  if (status === 'Failed') return 'bg-red-50 text-red-700';
  if (status === 'Cancelled') return 'bg-neutral-100 text-neutral-500';
  return 'bg-orange-50 text-orange-700';
}

export function AIEmailReminderPage() {
  const { toast } = useToast();

  const [fromName] = useState('Ruby Hospital');
  const [templateLang, setTemplateLang] = useState('en');
  const [createdTemplates, setCreatedTemplates] = useState<EmailTemplate[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);

  const [patients, setPatients] = useState<any[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(false);
  const [upcomingAppointments, setUpcomingAppointments] = useState<any[]>([]);
  const [loadingUpcomingAppointments, setLoadingUpcomingAppointments] = useState(false);
  const emailLookupAttempted = useRef<Set<string>>(new Set());
  const [emails, setEmails] = useState<EmailReminder[]>([]);
  const [loadingEmails, setLoadingEmails] = useState(false);
  const [emailCounts, setEmailCounts] = useState<EmailMessageCounts | null>(null);
  const [listTotal, setListTotal] = useState(0);
  const [listPages, setListPages] = useState(1);

  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [emailSearch, setEmailSearch] = useState<string>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [selectedEmail, setSelectedEmail] = useState<EmailReminder | null>(null);

  // Form State: 1. Send Template
  const [tplPatientIds, setTplPatientIds] = useState<string[]>([]);
  const [tplEmail, setTplEmail] = useState('');
  const [tplId, setTplId] = useState<number | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplLanguage, setTplLanguage] = useState('en');
  const [tplVariables, setTplVariables] = useState<Array<{ key: string; value: string }>>([
    { key: 'name', value: '' },
    { key: 'date', value: '' },
    { key: 'time', value: '' },
  ]);
  const [submittingTpl, setSubmittingTpl] = useState(false);

  // Form State: 2. Send Media
  const [mediaPatientIds, setMediaPatientIds] = useState<string[]>([]);
  const [mediaEmail, setMediaEmail] = useState('');
  const [mediaType, setMediaType] = useState('PDF');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaCaption, setMediaCaption] = useState('');
  const [submittingMedia, setSubmittingMedia] = useState(false);
  const mediaFileInputRef = useRef<HTMLInputElement>(null);

  // Form State: 3. Send Reminder
  const [remPatientIds, setRemPatientIds] = useState<string[]>([]);
  const [remApptId, setRemApptId] = useState('');
  const [remEmail, setRemEmail] = useState('');
  const [submittingRem, setSubmittingRem] = useState(false);
  const [patientAppointments, setPatientAppointments] = useState<any[]>([]);
  const [loadingPatientAppts, setLoadingPatientAppts] = useState(false);

  // Form State: 4. Broadcast Campaign
  const [campName, setCampName] = useState('');
  const [campContent, setCampContent] = useState('');
  const [campTemplate, setCampTemplate] = useState('');
  const [campEmails, setCampEmails] = useState<string[]>([]);
  const [newCampEmail, setNewCampEmail] = useState('');
  const [campSchedule, setCampSchedule] = useState('');
  const [submittingCamp, setSubmittingCamp] = useState(false);
  const [showCampConfirm, setShowCampConfirm] = useState(false);

  useOverlayScrollLockAny(selectedEmail !== null, showCampConfirm);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.templateLang) setTemplateLang(saved.templateLang);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ templateLang }));
  }, [templateLang]);

  const templates = useMemo(
    () => createdTemplates.filter((template) => (template.language || 'en').toLowerCase() === templateLang.toLowerCase()),
    [createdTemplates, templateLang]
  );

  const languageOptions = useMemo(() => {
    const codes = new Set<string>(['en', 'hi', 'mr']);
    createdTemplates.forEach((template) => {
      if (template.language?.trim()) codes.add(template.language.trim().toLowerCase());
    });
    return Array.from(codes);
  }, [createdTemplates]);

  const patientIndex = useMemo(() => buildPatientIndex(patients), [patients]);
  const patientSelectOptions = useMemo(
    () =>
      patients.map((p) => ({
        value: String(p.id),
        label: patientName(p),
        details: extractPatientEmail(p) || 'No email',
      })),
    [patients]
  );

  const reminderPatientSelectOptions = useMemo(() => {
    const options: Array<{ value: string; label: string; details: string }> = [];
    const seen = new Set<string>();

    for (const appt of upcomingAppointments) {
      const pid = appointmentPatientId(appt);
      if (!pid || seen.has(pid)) continue;
      seen.add(pid);

      const patient = findPatientForAppointment(appt, patientIndex);
      const email = extractPatientEmail(patient, appt, appt?.patient);
      options.push({
        value: pid,
        label: patient ? patientName(patient) : appointmentPatientName(appt) || `Patient ${pid}`,
        details: email || 'No email',
      });
    }

    return options;
  }, [patientIndex, upcomingAppointments]);

  const emailsForPatientIds = useCallback(
    (ids: string[]) =>
      ids
        .map((id) => {
          const fromList = patients.find((p) => patientLookupKeys(p).includes(id));
          if (fromList) {
            const email = extractPatientEmail(fromList);
            if (email) return email;
          }
          const appt = upcomingAppointments.find((a) => appointmentPatientId(a) === id);
          return extractPatientEmail(fromList, appt, appt?.patient);
        })
        .filter((email): email is string => Boolean(email && String(email).trim()))
        .join(', '),
    [patients, upcomingAppointments]
  );

  const fetchEmailTemplates = useCallback(async () => {
    setLoadingTemplates(true);
    try {
      const collected: EmailTemplate[] = [];
      let pageNum = 1;
      let totalPages = 1;

      do {
        const res = await listEmailTemplatesApi({ page: pageNum, size: 100 });
        const payload = res?.data;
        const pageItems = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.items)
            ? payload.items
            : [];
        collected.push(...pageItems);
        totalPages = Array.isArray(payload) ? 1 : Math.max(1, payload?.pages || 1);
        pageNum += 1;
      } while (pageNum <= totalPages);

      const unique = new Map<number, EmailTemplate>();
      collected.forEach((template) => {
        if (template?.id != null) unique.set(template.id, template);
      });
      setCreatedTemplates(
        Array.from(unique.values()).sort((a, b) => a.name.localeCompare(b.name))
      );
    } catch (err) {
      console.error('Failed to fetch email templates', err);
      showApiError(err, 'Failed to load email templates.');
      setCreatedTemplates([]);
    } finally {
      setLoadingTemplates(false);
    }
  }, []);

  const fetchPatients = useCallback(async () => {
    setLoadingPatients(true);
    try {
      const res = await listPatientsApi({ page: 1, size: 1000 });
      setPatients(unwrapListItems(res));
    } catch (err) {
      console.error('Failed to fetch patients', err);
    } finally {
      setLoadingPatients(false);
    }
  }, []);

  const fetchUpcomingAppointments = useCallback(async () => {
    setLoadingUpcomingAppointments(true);
    try {
      const res = await getUpcomingAppointmentsApi({ limit: 1000 });
      const raw = res?.data;
      const items = Array.isArray(raw)
        ? raw
        : Array.isArray((raw as any)?.items)
          ? (raw as any).items
          : [];
      setUpcomingAppointments(items);
    } catch (err) {
      console.error('Failed to fetch upcoming appointments', err);
      setUpcomingAppointments([]);
    } finally {
      setLoadingUpcomingAppointments(false);
    }
  }, []);

  const fetchEmails = useCallback(async () => {
    setLoadingEmails(true);
    try {
      const searchValue = emailSearch.trim();
      const listParams: ListEmailMessagesParams = {
        page,
        size: pageSize,
        ...(searchValue ? { search: searchValue } : {}),
        ...(dateFrom ? { start_date: dateFrom } : {}),
        ...(dateTo ? { end_date: dateTo } : {}),
        ...(mapStatusFilterToApi(statusFilter) ? { status: mapStatusFilterToApi(statusFilter) } : {}),
        ...(mapTypeFilterToSource(typeFilter) ? { source_type: mapTypeFilterToSource(typeFilter) } : {}),
      };

      const hasCardFilters = Boolean(statusFilter || typeFilter || searchValue || dateFrom || dateTo);
      const listPromise = listEmailRemindersApi(listParams);
      const countsPromise = hasCardFilters
        ? listEmailRemindersApi({ page: 1, size: 1 })
        : listPromise;

      const [listRes, countsRes] = await Promise.all([listPromise, countsPromise]);
      const list = unwrapEmailList(listRes);
      const countsPayload = unwrapEmailList(countsRes);

      setEmails(list.items.map(mapApiMessage));
      setListTotal(list.total);
      const nextPages = Math.max(1, list.pages || Math.ceil((list.total || 0) / pageSize) || 1);
      setListPages(nextPages);
      if (page > nextPages) {
        setPage(1);
      }
      if (countsPayload.counts) {
        setEmailCounts(countsPayload.counts);
      } else if (list.counts) {
        setEmailCounts(list.counts);
      }
    } catch (err) {
      console.error('Failed to fetch emails', err);
      showApiError(err, 'Failed to load email queue.');
    } finally {
      setLoadingEmails(false);
    }
  }, [page, pageSize, statusFilter, typeFilter, emailSearch, dateFrom, dateTo]);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  useEffect(() => {
    fetchEmailTemplates();
  }, [fetchEmailTemplates]);

  useEffect(() => {
    fetchUpcomingAppointments();
  }, [fetchUpcomingAppointments]);

  useEffect(() => {
    let cancelled = false;

    const enrichMissingPatientEmails = async () => {
      if (!upcomingAppointments.length) return;

      const missingIds = Array.from(
        new Set(
          upcomingAppointments
            .map((appt) => appointmentPatientId(appt))
            .filter((id) => {
              if (!id || emailLookupAttempted.current.has(id)) return false;
              const appt = upcomingAppointments.find((a) => appointmentPatientId(a) === id);
              const patient = appt ? findPatientForAppointment(appt, patientIndex) : undefined;
              return !extractPatientEmail(patient, appt, appt?.patient);
            })
        )
      ).slice(0, 80);

      if (missingIds.length === 0) return;
      missingIds.forEach((id) => emailLookupAttempted.current.add(id));

      const results = await Promise.allSettled(missingIds.map((id) => getPatientByIdApi(id)));
      if (cancelled) return;

      const extras = results
        .map((result) => (result.status === 'fulfilled' ? extractPatientRecord(result.value) : null))
        .filter((patient): patient is NonNullable<typeof patient> => Boolean(patient));

      if (extras.length === 0) return;

      setPatients((prev) => {
        const next = [...prev];
        for (const extra of extras) {
          const extraKeys = new Set(patientLookupKeys(extra));
          const idx = next.findIndex((p) => patientLookupKeys(p).some((key) => extraKeys.has(key)));
          if (idx >= 0) {
            next[idx] = { ...next[idx], ...extra };
          } else {
            next.push(extra);
          }
        }
        return next;
      });
    };

    void enrichMissingPatientEmails();
    return () => {
      cancelled = true;
    };
  }, [upcomingAppointments, patientIndex]);

  useEffect(() => {
    const fillIfEmpty = (ids: string[], current: string, setter: (value: string) => void) => {
      if (ids.length === 0 || current.trim()) return;
      const next = emailsForPatientIds(ids);
      if (next) setter(next);
    };
    fillIfEmpty(tplPatientIds, tplEmail, setTplEmail);
    fillIfEmpty(mediaPatientIds, mediaEmail, setMediaEmail);
    fillIfEmpty(remPatientIds, remEmail, setRemEmail);
  }, [
    emailsForPatientIds,
    tplPatientIds,
    tplEmail,
    mediaPatientIds,
    mediaEmail,
    remPatientIds,
    remEmail,
  ]);

  useEffect(() => {
    fetchEmails();
  }, [fetchEmails]);

  const applyTemplate = (template: EmailTemplate, notify = false) => {
    setTplId(template.id);
    setTplName(template.name);
    setTplLanguage((template.language || 'en').toLowerCase());
    const keys = templateVariableKeys(template);
    setTplVariables((prev) => {
      if (keys.length === 0) return prev;
      return keys.map((key) => ({
        key,
        value: prev.find((item) => item.key === key)?.value || '',
      }));
    });
    if (notify) toast.success(`${template.name} selected`);
  };

  const handleTplPatientsChange = (ids: string[]) => {
    setTplPatientIds(ids);
    setTplEmail(emailsForPatientIds(ids));
    if (ids.length === 1) {
      const patientObj = patients.find((p) => String(p.id) === ids[0]);
      setTplVariables((prev) =>
        prev.map((v) => (v.key === 'name' ? { ...v, value: patientName(patientObj) } : v))
      );
    } else {
      setTplVariables((prev) => prev.map((v) => (v.key === 'name' ? { ...v, value: '' } : v)));
    }
  };

  const addVariableRow = () => setTplVariables([...tplVariables, { key: '', value: '' }]);
  const removeVariableRow = (idx: number) => setTplVariables(tplVariables.filter((_, i) => i !== idx));
  const updateVariable = (idx: number, field: 'key' | 'value', val: string) => {
    const updated = [...tplVariables];
    updated[idx][field] = val;
    setTplVariables(updated);
  };

  const handleSendTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tplPatientIds.length === 0 || !tplId) {
      toast.error('Select at least one patient and a template.');
      return;
    }
    const tplEmails = tplEmail.split(',').map((e) => e.trim()).filter(Boolean);
    if (tplEmails.some((email) => !isValidEmail(email))) {
      toast.error('Enter a valid email address for each recipient.');
      return;
    }
    setSubmittingTpl(true);
    try {
      const varsObj: Record<string, string> = { clinic: fromName };
      tplVariables.forEach((item) => {
        if (item.key.trim()) varsObj[item.key.trim()] = formatTemplateVariableValue(item.key, item.value);
      });
      const res = await sendTemplateEmailApi({
        patient_ids: tplPatientIds.map(Number),
        template_id: tplId,
        template_name: tplName.trim() || undefined,
        language: tplLanguage,
        variables: varsObj,
      });
      if (res?.success !== false) {
        toast.success(res?.message || `Template email sent to ${tplPatientIds.length} patient(s)!`);
        setTplPatientIds([]);
        setTplEmail('');
        setTplVariables([
          { key: 'name', value: '' },
          { key: 'date', value: '' },
          { key: 'time', value: '' },
        ]);
        fetchEmails();
      }
    } catch (err) {
      showApiError(err, 'Failed to send template email.');
    } finally {
      setSubmittingTpl(false);
    }
  };

  const handleMediaPatientsChange = (ids: string[]) => {
    setMediaPatientIds(ids);
    setMediaEmail(emailsForPatientIds(ids));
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

  const handleSendMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mediaPatientIds.length === 0 || !mediaFile) {
      toast.error('Select at least one patient and a media file.');
      return;
    }
    const mediaEmails = mediaEmail.split(',').map((e) => e.trim()).filter(Boolean);
    if (mediaEmails.some((email) => !isValidEmail(email))) {
      toast.error('Enter a valid email address for each recipient.');
      return;
    }
    setSubmittingMedia(true);
    try {
      const caption = mediaCaption.trim() || `Please find the attached ${mediaType.toLowerCase()}.`;
      const res = await sendMediaEmailApi({
        patient_ids: mediaPatientIds.map(Number),
        file: mediaFile,
        message_type: mapMediaType(mediaType),
        caption,
      });
      if (res?.success !== false) {
        toast.success(res?.message || `Media email sent to ${mediaPatientIds.length} patient(s)!`);
        setMediaPatientIds([]);
        setMediaEmail('');
        setMediaFile(null);
        if (mediaFileInputRef.current) mediaFileInputRef.current.value = '';
        setMediaCaption('');
        fetchEmails();
      }
    } catch (err) {
      showApiError(err, 'Failed to send media email.');
    } finally {
      setSubmittingMedia(false);
    }
  };

  const handleRemPatientsChange = async (ids: string[]) => {
    setRemPatientIds(ids);
    setRemEmail(emailsForPatientIds(ids));
    setRemApptId('');
    if (ids.length !== 1) {
      setPatientAppointments([]);
      return;
    }
    setLoadingPatientAppts(true);
    try {
      const fromUpcoming = upcomingAppointments.filter((a) => {
        const aPid = a?.patient_id ?? a?.patient?.id;
        return String(aPid) === ids[0];
      });
      if (fromUpcoming.length > 0) {
        setPatientAppointments(fromUpcoming);
        return;
      }
      const res = await listAppointmentsApi({ patient_id: ids[0], page: 1, size: 50 });
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const items = (res?.data?.items || []).filter((a: any) => {
        const status = String(a?.appointment_status || a?.status || '').toLowerCase();
        if (['cancelled', 'completed', 'checked_out', 'no_show'].includes(status)) return false;
        const dateStr = a?.appointment_date || a?.date;
        if (!dateStr) return true;
        const apptDate = new Date(dateStr);
        if (Number.isNaN(apptDate.getTime())) return true;
        apptDate.setHours(0, 0, 0, 0);
        return apptDate >= today;
      });
      setPatientAppointments(items);
    } catch (err) {
      console.error('Failed to load patient appointments', err);
      setPatientAppointments([]);
    } finally {
      setLoadingPatientAppts(false);
    }
  };

  const handleSendReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (remPatientIds.length === 0) {
      toast.error('Select at least one patient.');
      return;
    }
    if (remPatientIds.length === 1 && !remApptId) {
      toast.error('Patient and appointment are required.');
      return;
    }
    const remEmails = remEmail.split(',').map((e) => e.trim()).filter(Boolean);
    if (remEmails.some((email) => !isValidEmail(email))) {
      toast.error('Enter a valid email address for each recipient.');
      return;
    }
    setSubmittingRem(true);
    try {
      const patientObj = patients.find((p) => String(p.id) === remPatientIds[0]);
      const appt = patientAppointments.find((a) => String(a.id) === remApptId);
      const notes =
        remPatientIds.length === 1
          ? [
              remApptId ? `Appointment #${remApptId}` : '',
              appointmentDate(appt) ? `date ${appointmentDate(appt)}` : '',
              appointmentTime(appt) ? `at ${appointmentTime(appt)}` : '',
              appointmentDoctor(appt) ? `with ${appointmentDoctor(appt)}` : '',
              patientName(patientObj) ? `patient ${patientName(patientObj)}` : '',
            ]
              .filter(Boolean)
              .join(', ')
          : `Appointment reminder for ${remPatientIds.length} patients`;
      const res = await sendEmailReminderApi({
        patient_ids: remPatientIds.map(Number),
        custom_notes: notes,
      });
      if (res?.success !== false) {
        toast.success(res?.message || `Appointment reminder emailed to ${remPatientIds.length} patient(s)!`);
        setRemPatientIds([]);
        setRemApptId('');
        setRemEmail('');
        setPatientAppointments([]);
        fetchEmails();
      }
    } catch (err) {
      showApiError(err, 'Failed to send reminder email.');
    } finally {
      setSubmittingRem(false);
    }
  };

  const addCampaignEmail = () => {
    const value = newCampEmail.trim();
    if (!value) return;
    if (!isValidEmail(value)) {
      toast.error('Enter a valid email address.');
      return;
    }
    if (campEmails.includes(value)) {
      toast.error('Email already added.');
      return;
    }
    setCampEmails([...campEmails, value]);
    setNewCampEmail('');
  };
  const removeCampaignEmail = (emailStr: string) => {
    setCampEmails(campEmails.filter((e) => e !== emailStr));
  };

  const handleSendCampaign = async () => {
    if (!campName.trim() || campEmails.length === 0) {
      toast.error('Campaign name and at least one email are required.');
      return;
    }
    if (campSchedule && new Date(campSchedule).getTime() <= Date.now()) {
      toast.error('Scheduled time must be in the future.');
      return;
    }
    setSubmittingCamp(true);
    setShowCampConfirm(false);
    try {
      const isLater = Boolean(campSchedule);
      const res = await broadcastEmailApi({
        campaign_name: campName.trim(),
        emails: campEmails,
        message_content: campContent.trim() || undefined,
        template_name: campTemplate.trim() || 'EMLT-4',
        scheduled_at: isLater ? new Date(campSchedule).toISOString() : undefined,
      });
      if (res?.success !== false) {
        toast.success(res?.message || (isLater ? 'Broadcast campaign scheduled.' : 'Broadcast campaign sent successfully!'));
        setCampName('');
        setCampContent('');
        setCampTemplate('');
        setCampEmails([]);
        setCampSchedule('');
        fetchEmails();
      }
    } catch (err) {
      showApiError(err, 'Failed to launch email broadcast.');
    } finally {
      setSubmittingCamp(false);
    }
  };

  const handleResend = async (item: EmailReminder) => {
    try {
      const res = await sendDirectEmailApi({
        to_email: item.email,
        subject: item.subject,
        body_html: `<p>${item.content}</p>`,
        body_text: item.content,
      });
      if (res?.success !== false) {
        toast.success(res?.message || 'Email resent.');
        setSelectedEmail(null);
        fetchEmails();
      }
    } catch (err) {
      showApiError(err, 'Failed to resend email.');
    }
  };

  const handleCancel = (_item: EmailReminder) => {
    toast.error('Cancel is not available on the email API yet.');
  };

  const kpis = useMemo(() => {
    const sentCount =
      emailCounts?.emails_sent ??
      emails.filter((m) => ['Sent', 'Delivered', 'Opened'].includes(m.delivery_status)).length;
    const deliveredCount =
      emailCounts?.delivered ??
      emails.filter((m) => ['Delivered', 'Opened'].includes(m.delivery_status)).length;
    const openedCount =
      emailCounts?.opened ?? emails.filter((m) => m.delivery_status === 'Opened').length;
    const pendingCount =
      emailCounts?.in_queue ?? emails.filter((m) => m.delivery_status === 'Pending').length;
    const computedDeliveryRate = sentCount > 0 ? Math.round((deliveredCount / sentCount) * 100) : 0;
    const computedReadRate = deliveredCount > 0 ? Math.round((openedCount / deliveredCount) * 100) : 0;
    const patientsEngaged =
      emailCounts?.patients_engaged ?? new Set(emails.map((m) => m.email)).size;

    return [
      { title: 'Emails Sent', value: sentCount, trend: 'Total tracked', icon: Send, color: 'indigo' as const },
      { title: 'Delivered', value: deliveredCount, trend: 'Inbox reached', icon: CheckCircle, color: 'emerald' as const },
      { title: 'Delivery Rate', value: formatRate(emailCounts?.delivery_rate, computedDeliveryRate), trend: 'Delivered vs sent', icon: Percent, color: 'sky' as const },
      { title: 'Read Rate', value: formatRate(emailCounts?.read_rate, computedReadRate), trend: 'Opened vs delivered', icon: MailOpen, color: 'violet' as const },
      { title: 'In Queue', value: pendingCount, trend: 'Pending delivery', icon: Clock, color: 'amber' as const },
      { title: 'Patients Engaged', value: patientsEngaged, trend: 'Active users', icon: Users, color: 'purple' as const },
    ];
  }, [emailCounts, emails]);

  const deliveryAnalytics = useMemo(() => {
    const sent =
      emailCounts?.emails_sent ??
      emails.filter((m) => ['Sent', 'Delivered', 'Opened'].includes(m.delivery_status)).length;
    const delivered =
      emailCounts?.delivered ??
      emails.filter((m) => ['Delivered', 'Opened'].includes(m.delivery_status)).length;
    const opened =
      emailCounts?.opened ?? emails.filter((m) => m.delivery_status === 'Opened').length;
    if (sent === 0 && delivered === 0 && opened === 0 && emails.length === 0) {
      return [
        { day: 'Mon', sent: 0, delivered: 0, opened: 0 },
        { day: 'Tue', sent: 0, delivered: 0, opened: 0 },
        { day: 'Wed', sent: 0, delivered: 0, opened: 0 },
        { day: 'Thu', sent: 0, delivered: 0, opened: 0 },
        { day: 'Fri', sent: 0, delivered: 0, opened: 0 },
      ];
    }
    return [{ day: 'Queue', sent, delivered, opened }];
  }, [emailCounts, emails]);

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
        onRefresh={() => {
          fetchEmails();
          fetchEmailTemplates();
        }}
        isRefreshing={loadingEmails}
        kpis={kpis}
        main={
          <div className="space-y-6">
            <div className="flex justify-center">
              <div className="inline-flex items-center gap-2.5 rounded-2xl border border-indigo-200 bg-indigo-50 px-5 py-2.5 shadow-sm">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white">
                  <Send size={15} />
                </span>
                <h3 className="text-sm sm:text-base font-extrabold uppercase tracking-wider text-indigo-800">
                  Send Messages, Media & Broadcast
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
              <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm flex flex-col h-full min-h-0">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 border-b border-neutral-100 pb-3 mb-4 flex items-center gap-1.5 shrink-0">
                  <FileCode className="text-indigo-600" size={16} />
                  Send Template Message
                </h3>
                <form onSubmit={handleSendTemplate} className="flex flex-col flex-1 gap-3 text-xs min-w-0">
                  <div>
                    <label className="font-semibold text-neutral-600 block mb-1">Patients <span className="text-rose-600">*</span></label>
                    <SearchableMultiSelect
                      options={patientSelectOptions}
                      values={tplPatientIds}
                      onChange={handleTplPatientsChange}
                      disabled={loadingPatients}
                      placeholder="Select one or more patients..."
                      searchPlaceholder="Search patient by name or email..."
                      emptyText="No matching patients found"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-neutral-600 block mb-1">Email Address <span className="text-rose-600">*</span></label>
                    <input
                      type="text"
                      className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      placeholder="Selected patient emails"
                      value={tplEmail}
                      onChange={(e) => setTplEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="font-semibold text-neutral-600 block mb-1">Template <span className="text-rose-600">*</span></label>
                      <select
                        className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                        value={tplId ?? ''}
                        onChange={(e) => {
                          const nextId = Number(e.target.value);
                          const selected = createdTemplates.find((template) => template.id === nextId);
                          if (selected) applyTemplate(selected);
                        }}
                        disabled={loadingTemplates}
                        required
                      >
                        <option value="">
                          {loadingTemplates ? 'Loading templates...' : 'Select a template'}
                        </option>
                        {createdTemplates.map((template) => (
                          <option key={template.id} value={template.id}>
                            {template.name}
                            {template.language ? ` (${languageLabel(template.language)})` : ''}
                            {template.is_active === false ? ' — inactive' : ''}
                          </option>
                        ))}
                      </select>
                      {!loadingTemplates && createdTemplates.length === 0 && (
                        <p className="mt-1 text-[11px] text-neutral-500">No email templates have been created yet.</p>
                      )}
                    </div>
                    <div>
                      <label className="font-semibold text-neutral-600 block mb-1">Language</label>
                      <select
                        className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                        value={tplLanguage}
                        onChange={(e) => setTplLanguage(e.target.value)}
                      >
                        {languageOptions.map((code) => (
                          <option key={code} value={code}>{languageLabel(code)}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-2 pt-2">
                    <div className="flex justify-between items-center">
                      <label className="font-bold text-neutral-700">Template Variables</label>
                      <button
                        type="button"
                        onClick={addVariableRow}
                        className="flex items-center gap-1 text-[10px] text-indigo-600 hover:text-indigo-700 font-bold cursor-pointer"
                      >
                        <Plus size={12} /> Add Variable
                      </button>
                    </div>
                    <div className="space-y-2">
                      {tplVariables.map((v, idx) => {
                        const valueType = templateVariableInputType(v.key);
                        return (
                        <div key={idx} className="flex gap-2 items-center min-w-0">
                          <input
                            type="text"
                            className="w-1/3 min-w-0 rounded-lg bg-neutral-50 border border-neutral-200 px-2 py-1.5 focus:ring-1 focus:ring-indigo-500"
                            placeholder="Key (e.g. name)"
                            value={v.key}
                            onChange={(e) => updateVariable(idx, 'key', e.target.value)}
                          />
                          <input
                            type={valueType}
                            className="flex-1 min-w-0 rounded-lg bg-neutral-50 border border-neutral-200 px-2 py-1.5 focus:ring-1 focus:ring-indigo-500"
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
                            className="text-neutral-400 hover:text-rose-500 p-1 cursor-pointer"
                            title="Delete Variable"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="flex justify-end mt-auto pt-4 border-t border-neutral-100">
                    <button
                      type="submit"
                      disabled={submittingTpl}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition duration-200 disabled:opacity-50 cursor-pointer"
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

              <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm flex flex-col h-full min-h-0">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 border-b border-neutral-100 pb-3 mb-4 flex items-center gap-1.5 shrink-0">
                  <FileText className="text-indigo-600" size={16} />
                  Send Media Message
                </h3>
                <form onSubmit={handleSendMedia} className="flex flex-col flex-1 gap-3 text-xs min-w-0">
                  <div>
                    <label className="font-semibold text-neutral-600 block mb-1">Patients <span className="text-rose-600">*</span></label>
                    <SearchableMultiSelect
                      options={patientSelectOptions}
                      values={mediaPatientIds}
                      onChange={handleMediaPatientsChange}
                      disabled={loadingPatients}
                      placeholder="Select one or more patients..."
                      searchPlaceholder="Search patient by name or email..."
                      emptyText="No matching patients found"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-neutral-600 block mb-1">Email Address <span className="text-rose-600">*</span></label>
                    <input
                      type="text"
                      className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      placeholder="Selected patient emails"
                      value={mediaEmail}
                      onChange={(e) => setMediaEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-neutral-600 block mb-1">Media Type <span className="text-rose-600">*</span></label>
                    <select
                      className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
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
                    <label className="font-semibold text-neutral-600 block mb-1">Media File <span className="text-rose-600">*</span></label>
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
                      className="w-full rounded-xl bg-neutral-50 border border-dashed border-neutral-300 px-3 py-2.5 text-left hover:border-indigo-400 hover:bg-indigo-50/40 focus:ring-1 focus:ring-indigo-500 focus:outline-none cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Upload size={14} className="text-indigo-600 shrink-0" />
                        <span className="truncate text-neutral-700">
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
                    <label className="font-semibold text-neutral-600 block mb-1">Caption</label>
                    <input
                      type="text"
                      className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      placeholder="Optional caption for media file..."
                      value={mediaCaption}
                      onChange={(e) => setMediaCaption(e.target.value)}
                    />
                  </div>
                  <div className="flex justify-end mt-auto pt-4 border-t border-neutral-100">
                    <button
                      type="submit"
                      disabled={submittingMedia}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition duration-200 disabled:opacity-50 cursor-pointer"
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
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
              <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm flex flex-col h-full min-h-0">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 border-b border-neutral-100 pb-3 mb-4 flex items-center gap-1.5 shrink-0">
                  <Clock className="text-indigo-600" size={16} />
                  Send Appointment Reminder
                </h3>
                <form onSubmit={handleSendReminder} className="flex flex-col flex-1 gap-3 text-xs min-w-0">
                  <div>
                    <label className="font-semibold text-neutral-600 block mb-1">Patients <span className="text-rose-600">*</span></label>
                    <SearchableMultiSelect
                      options={reminderPatientSelectOptions}
                      values={remPatientIds}
                      onChange={handleRemPatientsChange}
                      disabled={loadingPatients || loadingUpcomingAppointments}
                      placeholder="Select patients with upcoming appointments..."
                      searchPlaceholder="Search patient by name or email..."
                      emptyText="No patients with upcoming appointments"
                    />
                  </div>
                  {remPatientIds.length <= 1 && (
                    <div>
                      <label className="font-semibold text-neutral-600 block mb-1">
                        Patient Appointment <span className="text-rose-600">*</span> {loadingPatientAppts && <Loader2 className="animate-spin inline ml-1" size={10} />}
                      </label>
                      <select
                        className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 text-neutral-800 disabled:opacity-50 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                        value={remApptId}
                        onChange={(e) => setRemApptId(e.target.value)}
                        required={remPatientIds.length === 1}
                        disabled={remPatientIds.length !== 1 || patientAppointments.length === 0}
                      >
                        <option value="">-- Choose Active Slot --</option>
                        {patientAppointments.map((a) => (
                          <option key={a.id} value={a.id}>
                            ID: #{a.id} - Date: {a.appointment_date || a.date} at {a.appointment_time || a.time} ({a.status})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="font-semibold text-neutral-600 block mb-1">Email Address <span className="text-rose-600">*</span></label>
                    <input
                      type="text"
                      className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      placeholder="Selected patient emails"
                      value={remEmail}
                      onChange={(e) => setRemEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="flex justify-end mt-auto pt-4 border-t border-neutral-100">
                    <button
                      type="submit"
                      disabled={submittingRem || remPatientIds.length === 0 || (remPatientIds.length === 1 && !remApptId)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition duration-200 disabled:opacity-50 cursor-pointer"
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

              <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm flex flex-col h-full min-h-0">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 border-b border-neutral-100 pb-3 mb-4 flex items-center gap-1.5 shrink-0">
                  <Users className="text-indigo-600" size={16} />
                  Broadcast Campaign
                </h3>
                <div className="flex flex-col flex-1 gap-3 text-xs min-w-0">
                  <div>
                    <label className="font-semibold text-neutral-600 block mb-1">Campaign Name <span className="text-rose-600">*</span></label>
                    <input
                      type="text"
                      className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      placeholder="e.g. Free Eye Checkup Camp"
                      value={campName}
                      onChange={(e) => setCampName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-neutral-600 block mb-1">Message Content</label>
                    <textarea
                      rows={2}
                      className="w-full rounded-xl bg-neutral-50 border border-neutral-200 p-2.5 focus:ring-1 focus:ring-indigo-500 focus:outline-none text-xs"
                      placeholder="Broadcast message body details..."
                      value={campContent}
                      onChange={(e) => setCampContent(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-neutral-600 block mb-1">Template Name (Optional)</label>
                    <input
                      type="text"
                      className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      placeholder="e.g. promo_campaign_event"
                      value={campTemplate}
                      onChange={(e) => setCampTemplate(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-neutral-600 block mb-1">Schedule Date & Time</label>
                    <input
                      type="datetime-local"
                      className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 text-neutral-800 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      value={campSchedule}
                      onChange={(e) => setCampSchedule(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="font-bold text-neutral-600 block">Recipient Emails <span className="text-rose-600">*</span></label>
                    <div className="flex gap-2">
                      <input
                        type="email"
                        className="flex-1 rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-1.5 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                        placeholder="e.g. patient@example.com"
                        value={newCampEmail}
                        onChange={(e) => setNewCampEmail(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addCampaignEmail();
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={addCampaignEmail}
                        className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-900 text-white rounded-xl font-bold cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1 min-h-[64px] max-h-24 overflow-y-auto border border-neutral-100 p-2 rounded-xl bg-neutral-50 mt-1">
                      {campEmails.map((emailAddr) => (
                        <span key={emailAddr} className="inline-flex items-center gap-1 max-w-full px-2 py-0.5 bg-indigo-50 border border-indigo-200 text-indigo-800 rounded text-[10px] font-semibold break-all">
                          {emailAddr}
                          <button
                            type="button"
                            onClick={() => removeCampaignEmail(emailAddr)}
                            className="text-indigo-800 hover:text-rose-500 cursor-pointer"
                          >
                            <X size={10} />
                          </button>
                        </span>
                      ))}
                      {campEmails.length === 0 && (
                        <span className="text-neutral-400 italic text-[10px]">No email addresses added yet.</span>
                      )}
                    </div>
                  </div>
                  <div className="flex justify-end mt-auto pt-4 border-t border-neutral-100">
                    <button
                      type="button"
                      onClick={() => setShowCampConfirm(true)}
                      disabled={submittingCamp || !campName.trim() || campEmails.length === 0}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition duration-200 disabled:opacity-50 cursor-pointer"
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

            <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
              <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 border-b border-neutral-100 pb-3 mb-4">
                <div>
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900">Email Reminders Queue</h3>
                  <p className="text-[10px] text-neutral-400">Total processed emails: {listTotal}</p>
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
                    <option value="Media">Media</option>
                    <option value="Broadcast">Broadcast</option>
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
                      {emails.map((item) => (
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
                      {emails.length === 0 && (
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

              {listTotal > 0 && (
                <Pagination
                  page={page}
                  totalPages={listPages}
                  totalItems={listTotal}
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
                  onChange={(e) => setTemplateLang(e.target.value)}
                >
                  {languageOptions.map((code) => (
                    <option key={code} value={code}>{languageLabel(code)}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-3">
                {loadingTemplates && (
                  <p className="text-xs text-neutral-500">Loading email templates...</p>
                )}
                {!loadingTemplates && templates.length === 0 && (
                  <p className="text-xs text-neutral-500">No email templates found for this language.</p>
                )}
                {templates.map((t) => (
                  <div key={t.id} className="p-3 rounded-xl border border-neutral-100 bg-neutral-50">
                    <div className="flex justify-between items-center mb-1 gap-2">
                      <span className="font-bold text-xs text-neutral-900">{t.name}</span>
                      <button
                        type="button"
                        onClick={() => applyTemplate(t, true)}
                        className="text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                      >
                        Use template
                      </button>
                    </div>
                    <p className="text-xs text-neutral-600 mt-1">{templatePreview(t) || t.subject}</p>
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
      />

      {showCampConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full max-h-[85vh] overflow-y-auto border border-neutral-200 shadow-2xl space-y-4">
            <h4 className="font-extrabold text-sm text-neutral-900 uppercase tracking-wider flex items-center gap-1.5">
              <AlertCircle className="text-amber-500" size={16} /> Confirm Broadcast Launch
            </h4>
            <p className="text-xs text-neutral-600 leading-relaxed">
              You are about to launch a broadcast campaign named <strong className="text-neutral-900">&quot;{campName}&quot;</strong> to{' '}
              <strong className="text-neutral-900">{campEmails.length} recipients</strong>.
            </p>
            <div className="flex gap-3 justify-end text-xs pt-2">
              <button
                type="button"
                onClick={() => setShowCampConfirm(false)}
                className="px-3 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSendCampaign}
                disabled={submittingCamp}
                className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
              >
                {submittingCamp ? 'Launching...' : 'Confirm Launch'}
              </button>
            </div>
          </div>
        </div>
      )}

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
