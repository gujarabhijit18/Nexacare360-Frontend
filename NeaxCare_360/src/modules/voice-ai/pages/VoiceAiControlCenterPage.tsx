import { useCallback, useEffect, useMemo, useState } from 'react';
import { Mic, Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react';
import api, { getApiErrorMessage } from '@/api/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { useToast } from '@/hooks/useToast';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';
import {
  AnalyticsSection,
  CallbackTickets,
  DocumentSection,
  FAQSection,
  PolicySection,
  VoiceAIOverview,
  VoiceAIPageSkeleton,
  VoiceAISectionNav,
  VoicePreview,
} from '../components';
import {
  analyticsByRange,
  initialCallbackTickets,
  initialDocuments,
  initialOverviewStats,
  initialPolicies,
  VOICE_LANGUAGES,
  VOICE_PROFILES,
} from '../data';
import {
  createDocumentApi,
  createFaqApi,
  createPolicyApi,
  getAnalyticsSummaryApi,
  getVoiceConfigApi,
  createVoiceConfigApi,
  updateVoiceConfigApi,
  listCallbackTicketsApi,
  listDocumentsApi,
  listFaqsApi,
  listPoliciesApi,
  seedFaqsApi,
  updateDocumentApi,
  updateFaqApi,
  updatePolicyApi,
} from '../api/voiceAiApi';
import type {
  AnalyticsDateRange,
  CallbackTicket,
  CallbackTicketApiResponse,
  CallbackTicketStatus,
  CreateDocumentPayload,
  CreateFaqPayload,
  CreatePolicyPayload,
  UpdateDocumentPayload,
  UpdateFaqPayload,
  UpdatePolicyPayload,
  VoiceAiSectionId,
  VoiceAnalyticsSummaryApiResponse,
  VoiceConfiguration,
  VoiceConfig,
  CreateVoiceConfigPayload,
  UpdateVoiceConfigPayload,
  VoiceDocument,
  VoiceDocumentApiResponse,
  VoiceFaq,
  VoiceFaqApiResponse,
  VoicePolicy,
  VoicePolicyApiResponse,
} from '../types';
import { API_LANGUAGE_CODES, LANGUAGE_DISPLAY_TO_CODE } from '../types';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


function nowIso() {
  return new Date().toISOString();
}

function createId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function mapApiFaqToFrontend(apiFaq: VoiceFaqApiResponse): VoiceFaq {
  return {
    id: String(apiFaq.id),
    question: apiFaq.question,
    answer: apiFaq.answer,
    language: API_LANGUAGE_CODES[apiFaq.language] || apiFaq.language,
    category: 'General',
    tags: apiFaq.tags
      ? apiFaq.tags.split(',').map((t) => t.trim()).filter(Boolean)
      : [],
    active: apiFaq.is_active,
    updatedAt: apiFaq.created_at,
  };
}

function mapApiPolicyToFrontend(apiPolicy: VoicePolicyApiResponse): VoicePolicy {
  return {
    id: String(apiPolicy.id),
    title: apiPolicy.title,
    category: apiPolicy.category || 'General',
    language: API_LANGUAGE_CODES[apiPolicy.language] || apiPolicy.language || 'English',
    body: apiPolicy.body,
    active: apiPolicy.is_active,
    updatedAt: apiPolicy.created_at,
  };
}

function mapApiDocumentToFrontend(apiDoc: VoiceDocumentApiResponse): VoiceDocument {
  return {
    id: String(apiDoc.id),
    title: apiDoc.title,
    description: apiDoc.content ? (apiDoc.content.slice(0, 120) + (apiDoc.content.length > 120 ? '...' : '')) : '',
    content: apiDoc.content,
    source: apiDoc.source || 'Hospital Admin',
    language: API_LANGUAGE_CODES[apiDoc.language] || apiDoc.language || 'English',
    category: 'General',
    active: apiDoc.is_active,
    updatedAt: apiDoc.created_at,
  };
}

function mapApiTicketToFrontend(apiTicket: CallbackTicketApiResponse): CallbackTicket {
  const mapStatus = (s: string): CallbackTicketStatus => {
    const norm = (s || '').toLowerCase();
    if (norm.includes('pending')) return 'Pending';
    if (norm.includes('progress')) return 'In Progress';
    if (norm.includes('complete') || norm.includes('resolved')) return 'Completed';
    if (norm.includes('fail')) return 'Failed';
    return 'Pending';
  };

  return {
    id: `TCK-${apiTicket.id}`,
    patientId: apiTicket.patient_id ? `PAT-${apiTicket.patient_id}` : 'PAT-N/A',
    patientName: `Patient #${apiTicket.patient_id || apiTicket.id}`,
    phone: apiTicket.phone || 'N/A',
    reason: apiTicket.reason || 'Callback requested',
    status: mapStatus(apiTicket.status),
    language: API_LANGUAGE_CODES[apiTicket.language] || apiTicket.language || 'English',
    createdAt: apiTicket.created_at || new Date().toISOString(),
    assignedTo: 'Front Desk Team',
  };
}

/**
 * Get current hospital_id dynamically from session / JWT context.
 * Prioritizes active JWT access token claims so URL hospital_id matches the Bearer token scope.
 */
function getHospitalId(): number {
  // 1. FIRST Priority: Explicit standalone hospital_id in localStorage
  const stored = localStorage.getItem('hospital_id') || localStorage.getItem('hospitalId');
  if (stored && !isNaN(Number(stored)) && Number(stored) > 0) {
    return Number(stored);
  }

  // 2. SECOND Priority: nexacare_session user profile
  try {
    const rawSession = localStorage.getItem('nexacare_session');
    if (rawSession) {
      const parsed = JSON.parse(rawSession);
      const u = parsed.user || parsed;
      if (u?.hospital_id && !isNaN(Number(u.hospital_id)) && Number(u.hospital_id) > 0) {
        return Number(u.hospital_id);
      }
      if (u?.hospitalId && !isNaN(Number(u.hospitalId)) && Number(u.hospitalId) > 0) {
        return Number(u.hospitalId);
      }
      if (u?.hosp_id && !isNaN(Number(u.hosp_id)) && Number(u.hosp_id) > 0) {
        return Number(u.hosp_id);
      }
      if (u?.hospital_profile_id && !isNaN(Number(u.hospital_profile_id)) && Number(u.hospital_profile_id) > 0) {
        return Number(u.hospital_profile_id);
      }
    }
  } catch (e) {
    // Ignore session parse error
  }

  // 3. THIRD Priority: Active JWT access token payload claims (only true hospital_id claims)
  try {
    const token =
      localStorage.getItem('access_token') ||
      localStorage.getItem('token') ||
      localStorage.getItem('auth_token');
    if (token) {
      const parts = token.split('.');
      if (parts.length === 3) {
        const base64Url = parts[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(
          atob(base64)
            .split('')
            .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
            .join('')
        );
        const payload = JSON.parse(jsonPayload);
        if (payload) {
          if (payload.hospital_id && !isNaN(Number(payload.hospital_id)) && Number(payload.hospital_id) > 0) {
            return Number(payload.hospital_id);
          }
          if (payload.hospitalId && !isNaN(Number(payload.hospitalId)) && Number(payload.hospitalId) > 0) {
            return Number(payload.hospitalId);
          }
          if (payload.hosp_id && !isNaN(Number(payload.hosp_id)) && Number(payload.hosp_id) > 0) {
            return Number(payload.hosp_id);
          }
          if (payload.hospital_profile_id && !isNaN(Number(payload.hospital_profile_id)) && Number(payload.hospital_profile_id) > 0) {
            return Number(payload.hospital_profile_id);
          }
        }
      }
    }
  } catch (e) {
    // Ignore JWT decode error
  }

  return 1;
}

interface VoiceConfigFormData {
  telephony_provider: string;
  voice_gender: string;
  voice_profile: string;
  default_language: string;
  reception_number: string;
  retry_count: number;
  from_number: string;
  inbound_did: string;
  external_sid: string;
  external_api_token: string;
  exotel_sid: string;
  exotel_api_key: string;
  exotel_api_token: string;
  exotel_subdomain: string;
  is_active: boolean;
}

const defaultFormState: VoiceConfigFormData = {
  telephony_provider: 'Twilio',
  voice_gender: 'Female',
  voice_profile: 'Professional Female',
  default_language: 'en',
  reception_number: '',
  retry_count: 3,
  from_number: '',
  inbound_did: '',
  external_sid: '',
  external_api_token: '',
  exotel_sid: '',
  exotel_api_key: '',
  exotel_api_token: '',
  exotel_subdomain: '',
  is_active: true,
};

const inputClassNames =
  'w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3.5 py-2 text-sm text-neutral-900 dark:text-neutral-100 shadow-sm placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all';
const selectClassNames =
  'w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3.5 py-2 text-sm text-neutral-900 dark:text-neutral-100 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all';

export function VoiceAiControlCenterPage() {
  const { toast } = useToast();
  const { theme } = useApp();
  const [bootLoading, setBootLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<VoiceAiSectionId>('voice-configuration');

  // Voice Configuration State
  const [configLoading, setConfigLoading] = useState(true);
  const [configSaving, setConfigSaving] = useState(false);
  const [configExists, setConfigExists] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [formState, setFormState] = useState<VoiceConfigFormData>(defaultFormState);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [showApiKey, setShowApiKey] = useState(false);
  const [showApiToken, setShowApiToken] = useState(false);

  // Subsections Data State
  const [policies, setPolicies] = useState<VoicePolicy[]>([]);
  const [policyLoading, setPolicyLoading] = useState(false);
  const [policyCreating, setPolicyCreating] = useState(false);
  const [policyUpdating, setPolicyUpdating] = useState(false);
  const [policyLanguageFilter, setPolicyLanguageFilter] = useState<string | null>(null);
  const [policyError, setPolicyError] = useState<string | null>(null);

  const [documents, setDocuments] = useState<VoiceDocument[]>([]);
  const [docLoading, setDocLoading] = useState(false);
  const [docCreating, setDocCreating] = useState(false);
  const [docUpdating, setDocUpdating] = useState(false);
  const [docLanguageFilter, setDocLanguageFilter] = useState<string | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

  const [tickets, setTickets] = useState<CallbackTicket[]>([]);
  const [ticketLoading, setTicketLoading] = useState(false);
  const [ticketError, setTicketError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Analytics API State
  const [analyticsSummary, setAnalyticsSummary] = useState<VoiceAnalyticsSummaryApiResponse | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);
  const [analyticsRange, setAnalyticsRange] = useState<AnalyticsDateRange>('30d');

  // FAQ API State
  const [faqs, setFaqs] = useState<VoiceFaq[]>([]);
  const [faqLoading, setFaqLoading] = useState(false);
  const [faqCreating, setFaqCreating] = useState(false);
  const [faqUpdating, setFaqUpdating] = useState(false);
  const [faqSeeding, setFaqSeeding] = useState(false);
  const [faqUpdatingId, setFaqUpdatingId] = useState<string | null>(null);
  const [faqLanguageFilter, setFaqLanguageFilter] = useState<string | null>(null);
  const [faqError, setFaqError] = useState<string | null>(null);

  // GET Voice Configuration
  const fetchVoiceConfig = useCallback(async () => {
    setConfigLoading(true);
    setConfigError(null);
    const hospitalId = getHospitalId();

    try {
      const data: VoiceConfig = await getVoiceConfigApi(hospitalId);
      if (data && (data.id !== undefined || data.telephony_provider)) {
        setConfigExists(true);
        const extSid = data.external_sid || (data as any).exotel_sid || '';
        const extToken = data.external_api_token || (data as any).exotel_api_token || (data as any).exotel_api_key || '';
        setFormState({
          telephony_provider: data.telephony_provider || 'Twilio',
          voice_gender: data.voice_gender || 'Female',
          voice_profile: data.voice_profile || 'Professional Female',
          default_language: data.default_language || 'en',
          reception_number: data.reception_number || '',
          retry_count: typeof data.retry_count === 'number' ? data.retry_count : 3,
          from_number: data.from_number || '',
          inbound_did: data.inbound_did || '',
          external_sid: extSid,
          external_api_token: extToken,
          exotel_sid: (data as any).exotel_sid || extSid,
          exotel_api_key: (data as any).exotel_api_key || extToken,
          exotel_api_token: (data as any).exotel_api_token || extToken,
          exotel_subdomain: (data as any).exotel_subdomain || '',
          is_active: data.is_active ?? true,
        });
      } else {
        setConfigExists(false);
        setFormState(defaultFormState);
      }
    } catch (err: any) {
      if (err?.status === 404 || err?.response?.status === 404) {
        setConfigExists(false);
        setFormState(defaultFormState);
      } else {
        const msg = getApiErrorMessage(err) || 'Unable to load voice configuration. Please try again.';
        setConfigError(msg);
      }
    } finally {
      setConfigLoading(false);
    }
  }, []);

  const fetchFaqs = useCallback(async (language?: string | null) => {
    setFaqLoading(true);
    setFaqError(null);
    const hospitalId = getHospitalId();
    try {
      const data = await listFaqsApi(hospitalId, language);
      setFaqs(data.map(mapApiFaqToFrontend));
    } catch (err: any) {
      const msg = getApiErrorMessage(err) || 'Unable to load FAQs. Please try again.';
      setFaqError(msg);
    } finally {
      setFaqLoading(false);
    }
  }, []);

  const fetchPolicies = useCallback(async (language?: string | null) => {
    setPolicyLoading(true);
    setPolicyError(null);
    const hospitalId = getHospitalId();
    try {
      const data = await listPoliciesApi(hospitalId, language);
      setPolicies(data.map(mapApiPolicyToFrontend));
    } catch (err: any) {
      const msg = getApiErrorMessage(err) || 'Unable to load policies. Please try again.';
      setPolicyError(msg);
    } finally {
      setPolicyLoading(false);
    }
  }, []);

  const fetchDocuments = useCallback(async (language?: string | null) => {
    setDocLoading(true);
    setDocError(null);
    const hospitalId = getHospitalId();
    try {
      const data = await listDocumentsApi(hospitalId, language);
      setDocuments(data.map(mapApiDocumentToFrontend));
    } catch (err: any) {
      const msg = getApiErrorMessage(err) || 'Unable to load documents. Please try again.';
      setDocError(msg);
    } finally {
      setDocLoading(false);
    }
  }, []);

  const fetchAnalyticsSummary = useCallback(async (selectedRange: AnalyticsDateRange) => {
    setAnalyticsLoading(true);
    setAnalyticsError(null);
    const hospitalId = getHospitalId();

    const now = new Date();
    let startIso: string | null = null;
    const endIso = now.toISOString();

    if (selectedRange === 'today') {
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      startIso = startOfDay.toISOString();
    } else if (selectedRange === '7d') {
      const d = new Date(now);
      d.setDate(d.getDate() - 7);
      startIso = d.toISOString();
    } else if (selectedRange === '30d') {
      const d = new Date(now);
      d.setDate(d.getDate() - 30);
      startIso = d.toISOString();
    } else if (selectedRange === '90d') {
      const d = new Date(now);
      d.setDate(d.getDate() - 90);
      startIso = d.toISOString();
    }

    try {
      const data = await getAnalyticsSummaryApi(hospitalId, startIso, endIso);
      setAnalyticsSummary(data);
    } catch (err: any) {
      const msg = getApiErrorMessage(err) || 'Unable to load analytics summary. Please try again.';
      setAnalyticsError(msg);
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  const fetchTickets = useCallback(async () => {
    setTicketLoading(true);
    setTicketError(null);
    const hospitalId = getHospitalId();
    try {
      const data = await listCallbackTicketsApi(hospitalId, 50);
      setTickets(data.map(mapApiTicketToFrontend));
    } catch (err: any) {
      const msg = getApiErrorMessage(err) || 'Unable to load callback tickets. Please try again.';
      setTicketError(msg);
    } finally {
      setTicketLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setBootLoading(false), 350);
    fetchVoiceConfig();
    return () => window.clearTimeout(t);
  }, [fetchVoiceConfig]);

  useEffect(() => {
    if (activeSection === 'faqs') {
      fetchFaqs(faqLanguageFilter);
    }
  }, [activeSection, faqLanguageFilter, fetchFaqs]);

  useEffect(() => {
    if (activeSection === 'policies') {
      fetchPolicies(policyLanguageFilter);
    }
  }, [activeSection, policyLanguageFilter, fetchPolicies]);

  useEffect(() => {
    if (activeSection === 'documents') {
      fetchDocuments(docLanguageFilter);
    }
  }, [activeSection, docLanguageFilter, fetchDocuments]);

  useEffect(() => {
    if (activeSection === 'analytics') {
      fetchAnalyticsSummary(analyticsRange);
    }
  }, [activeSection, analyticsRange, fetchAnalyticsSummary]);

  useEffect(() => {
    if (activeSection === 'callback-tickets') {
      fetchTickets();
    }
  }, [activeSection, fetchTickets]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchVoiceConfig();
    if (activeSection === 'faqs') {
      await fetchFaqs(faqLanguageFilter);
    }
    if (activeSection === 'policies') {
      await fetchPolicies(policyLanguageFilter);
    }
    if (activeSection === 'documents') {
      await fetchDocuments(docLanguageFilter);
    }
    if (activeSection === 'analytics') {
      await fetchAnalyticsSummary(analyticsRange);
    }
    if (activeSection === 'callback-tickets') {
      await fetchTickets();
    }
    setRefreshing(false);
    toast.success('Voice AI Control Center data refreshed');
  };

  const updateFormField = <K extends keyof VoiceConfigFormData>(
    field: K,
    value: VoiceConfigFormData[K]
  ) => {
    setFormState((prev) => ({ ...prev, [field]: value }));
    if (validationErrors[field]) {
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  // Frontend Form Validation
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    if (!formState.telephony_provider) {
      errors.telephony_provider = 'Telephony provider is required';
    }
    if (!formState.voice_gender) {
      errors.voice_gender = 'Voice gender is required';
    }
    if (!formState.default_language) {
      errors.default_language = 'Default language is required';
    }
    if (formState.retry_count < 0) {
      errors.retry_count = 'Retry count cannot be negative';
    }

    const phoneRegex = /^[+]?[0-9\s()\-]{7,20}$/;
    if (formState.reception_number && !phoneRegex.test(formState.reception_number)) {
      errors.reception_number = 'Please enter a valid phone number format';
    }
    if (formState.from_number && !phoneRegex.test(formState.from_number)) {
      errors.from_number = 'Please enter a valid phone number format';
    }

    if (formState.telephony_provider === 'exotel') {
      if (!formState.exotel_sid.trim()) {
        errors.exotel_sid = 'Exotel SID is required when Exotel is selected';
      }
      if (!formState.exotel_api_key.trim()) {
        errors.exotel_api_key = 'Exotel API Key is required when Exotel is selected';
      }
      if (!formState.exotel_api_token.trim()) {
        errors.exotel_api_token = 'Exotel API Token is required when Exotel is selected';
      }
      if (!formState.exotel_subdomain.trim()) {
        errors.exotel_subdomain = 'Exotel Subdomain is required when Exotel is selected';
      }
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // CREATE (POST) / UPDATE (PUT) Voice Configuration Handler
  const handleSaveVoiceConfiguration = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!validateForm()) {
      toast.error('Please fix validation errors before saving.');
      return;
    }

    setConfigSaving(true);
    setSaveError(null);
    const hospitalId = getHospitalId();

    const extSid = formState.external_sid.trim() || formState.exotel_sid.trim();
    const extToken = formState.external_api_token.trim() || formState.exotel_api_token.trim() || formState.exotel_api_key.trim();

    try {
      let savedData: VoiceConfig;
      if (configExists) {
        // PUT Endpoint: /api/v1/voice/hospitals/{hospital_id}/voice-config
        const payload: UpdateVoiceConfigPayload = {
          telephony_provider: formState.telephony_provider,
          voice_gender: formState.voice_gender,
          voice_profile: formState.voice_profile,
          default_language: formState.default_language,
          reception_number: formState.reception_number,
          retry_count: Number(formState.retry_count) || 0,
          from_number: formState.from_number,
          inbound_did: formState.inbound_did,
          external_sid: extSid,
          external_api_token: extToken,
          is_active: formState.is_active,
        };
        savedData = await updateVoiceConfigApi(hospitalId, payload);
      } else {
        // POST Endpoint: /api/v1/voice/hospitals/{hospital_id}/voice-config (includes hospital_id in URL path and body)
        const payload: CreateVoiceConfigPayload = {
          hospital_id: hospitalId,
          telephony_provider: formState.telephony_provider,
          voice_gender: formState.voice_gender,
          voice_profile: formState.voice_profile,
          default_language: formState.default_language,
          reception_number: formState.reception_number,
          retry_count: Number(formState.retry_count) || 0,
          from_number: formState.from_number,
          inbound_did: formState.inbound_did,
          external_sid: extSid,
          external_api_token: extToken,
          is_active: formState.is_active,
        };
        savedData = await createVoiceConfigApi(hospitalId, payload);
      }

      if (savedData) {
        setConfigExists(true);
        const newExtSid = savedData.external_sid || (savedData as any).exotel_sid || extSid;
        const newExtToken = savedData.external_api_token || (savedData as any).exotel_api_token || extToken;
        setFormState({
          telephony_provider: savedData.telephony_provider || formState.telephony_provider,
          voice_gender: savedData.voice_gender || formState.voice_gender,
          voice_profile: savedData.voice_profile ?? formState.voice_profile,
          default_language: savedData.default_language ?? formState.default_language,
          reception_number: savedData.reception_number ?? formState.reception_number,
          retry_count: typeof savedData.retry_count === 'number' ? savedData.retry_count : formState.retry_count,
          from_number: savedData.from_number ?? formState.from_number,
          inbound_did: savedData.inbound_did ?? formState.inbound_did,
          external_sid: newExtSid,
          external_api_token: newExtToken,
          exotel_sid: (savedData as any).exotel_sid || newExtSid,
          exotel_api_key: (savedData as any).exotel_api_key || newExtToken,
          exotel_api_token: (savedData as any).exotel_api_token || newExtToken,
          exotel_subdomain: (savedData as any).exotel_subdomain || formState.exotel_subdomain,
          is_active: savedData.is_active ?? formState.is_active,
        });
      }
      toast.success(
        configExists
          ? 'Voice configuration updated successfully.'
          : 'Voice configuration created successfully.'
      );
    } catch (err: any) {
      const msg = getApiErrorMessage(err) || 'Unable to save voice configuration. Please try again.';
      setSaveError(msg);
      toast.error(msg);
    } finally {
      setConfigSaving(false);
    }
  };

  const previewConfig: VoiceConfiguration = useMemo(
    () => ({
      provider: formState.telephony_provider === 'exotel' ? 'Exotel' : 'Twilio',
      voiceGender:
        formState.voice_gender === 'male'
          ? 'Male'
          : formState.voice_gender === 'neutral'
            ? 'Neutral'
            : 'Female',
      voiceProfile: formState.voice_profile,
      defaultLanguage: formState.default_language,
      receptionNumber: formState.reception_number,
      retryCount: formState.retry_count,
      fromNumber: formState.from_number,
      inboundDid: formState.inbound_did,
      exotelSid: formState.exotel_sid,
      exotelApiKey: formState.exotel_api_key,
      exotelToken: formState.exotel_api_token,
      exotelSubdomain: formState.exotel_subdomain,
      aiStatus: formState.is_active ? 'Active' : 'Inactive',
    }),
    [formState]
  );

  const overviewStats = useMemo(
    () => ({
      ...initialOverviewStats,
      aiStatus: previewConfig.aiStatus,
      provider: previewConfig.provider,
      defaultLanguage: previewConfig.defaultLanguage,
      receptionNumber: previewConfig.receptionNumber,
    }),
    [previewConfig]
  );

  const analyticsData = useMemo(() => {
    const key = analyticsRange === 'custom' ? '30d' : analyticsRange;
    return analyticsByRange[key];
  }, [analyticsRange]);

  // ─── FAQ API Handlers ──────────────────────────────────────────────────────

  const handleCreateFAQ = async (payload: Omit<VoiceFaq, 'id' | 'updatedAt'>) => {
    setFaqCreating(true);
    const hospitalId = getHospitalId();
    try {
      const apiPayload: CreateFaqPayload = {
        hospital_id: hospitalId,
        question: payload.question,
        answer: payload.answer,
        language: payload.language,
        tags: payload.tags.join(', '),
        is_active: payload.active,
      };
      const created = await createFaqApi(hospitalId, apiPayload);
      setFaqs((prev) => [mapApiFaqToFrontend(created), ...prev]);
      toast.success('FAQ created successfully.');
    } catch (err: any) {
      const msg = getApiErrorMessage(err) || 'Unable to save FAQ. Please try again.';
      toast.error(msg);
    } finally {
      setFaqCreating(false);
    }
  };

  const handleUpdateFAQ = async (id: string, payload: Omit<VoiceFaq, 'id' | 'updatedAt'>) => {
    setFaqUpdating(true);
    setFaqUpdatingId(id);
    const faqId = Number(id);
    try {
      const apiPayload: UpdateFaqPayload = {
        question: payload.question,
        answer: payload.answer,
        language: payload.language,
        tags: payload.tags.join(', '),
        is_active: payload.active,
      };
      const updated = await updateFaqApi(faqId, apiPayload);
      setFaqs((prev) =>
        prev.map((faq) => (faq.id === id ? mapApiFaqToFrontend(updated) : faq))
      );
      toast.success('FAQ updated successfully.');
    } catch (err: any) {
      const msg = getApiErrorMessage(err) || 'Unable to save FAQ. Please try again.';
      toast.error(msg);
    } finally {
      setFaqUpdating(false);
      setFaqUpdatingId(null);
    }
  };

  const handleToggleFAQ = async (id: string) => {
    const faq = faqs.find((f) => f.id === id);
    if (!faq) return;

    setFaqUpdatingId(id);
    const faqId = Number(id);
    try {
      const apiPayload: UpdateFaqPayload = {
        question: faq.question,
        answer: faq.answer,
        language: faq.language,
        tags: faq.tags.join(', '),
        is_active: !faq.active,
      };
      const updated = await updateFaqApi(faqId, apiPayload);
      setFaqs((prev) =>
        prev.map((f) => (f.id === id ? mapApiFaqToFrontend(updated) : f))
      );
      toast.success('FAQ status updated.');
    } catch (err: any) {
      const msg = getApiErrorMessage(err) || 'Unable to update FAQ status. Please try again.';
      toast.error(msg);
    } finally {
      setFaqUpdatingId(null);
    }
  };

  const handleDeleteFAQ = async (id: string) => {
    const faq = faqs.find((f) => f.id === id);
    if (!faq) return;

    setFaqUpdatingId(id);
    const faqId = Number(id);
    try {
      const apiPayload: UpdateFaqPayload = {
        question: faq.question,
        answer: faq.answer,
        language: faq.language,
        tags: faq.tags.join(', '),
        is_active: false,
      };
      await updateFaqApi(faqId, apiPayload);
      setFaqs((prev) => prev.filter((f) => f.id !== id));
      toast.success('FAQ deleted successfully.');
    } catch (err: any) {
      const msg = getApiErrorMessage(err) || 'Unable to delete FAQ. Please try again.';
      toast.error(msg);
    } finally {
      setFaqUpdatingId(null);
    }
  };

  const handleSeedFAQs = async () => {
    setFaqSeeding(true);
    const hospitalId = getHospitalId();
    try {
      await seedFaqsApi(hospitalId);
      await fetchFaqs(faqLanguageFilter);
      toast.success('Seed FAQs added to knowledge base.');
    } catch (err: any) {
      const msg = getApiErrorMessage(err) || 'Unable to seed FAQs. Please try again.';
      toast.error(msg);
    } finally {
      setFaqSeeding(false);
    }
  };

  const handleCreatePolicy = async (payload: Omit<VoicePolicy, 'id' | 'updatedAt'>) => {
    setPolicyCreating(true);
    const hospitalId = getHospitalId();
    try {
      const langCode = LANGUAGE_DISPLAY_TO_CODE[payload.language] || payload.language.toLowerCase();
      const apiPayload: CreatePolicyPayload = {
        title: payload.title,
        body: payload.body,
        language: langCode,
        category: payload.category,
        is_active: payload.active,
      };
      const created = await createPolicyApi(hospitalId, apiPayload);
      setPolicies((prev) => [mapApiPolicyToFrontend(created), ...prev]);
      toast.success('Policy created successfully.');
      return true;
    } catch (err: any) {
      const msg = getApiErrorMessage(err) || 'Unable to create policy. Please try again.';
      toast.error(msg);
      return false;
    } finally {
      setPolicyCreating(false);
    }
  };

  const handleUpdatePolicy = async (id: string, payload: Omit<VoicePolicy, 'id' | 'updatedAt'>) => {
    setPolicyUpdating(true);
    const policyId = Number(id);
    try {
      const langCode = LANGUAGE_DISPLAY_TO_CODE[payload.language] || payload.language.toLowerCase();
      const apiPayload: UpdatePolicyPayload = {
        title: payload.title,
        body: payload.body,
        language: langCode,
        category: payload.category,
        is_active: payload.active,
      };
      const updated = await updatePolicyApi(policyId, apiPayload);
      setPolicies((prev) =>
        prev.map((policy) => (policy.id === id ? mapApiPolicyToFrontend(updated) : policy))
      );
      toast.success('Policy updated successfully.');
      return true;
    } catch (err: any) {
      const msg = getApiErrorMessage(err) || 'Unable to update policy. Please try again.';
      toast.error(msg);
      return false;
    } finally {
      setPolicyUpdating(false);
    }
  };

  const handleTogglePolicy = async (id: string) => {
    const policy = policies.find((p) => p.id === id);
    if (!policy) return;

    const policyId = Number(id);
    try {
      const langCode = LANGUAGE_DISPLAY_TO_CODE[policy.language] || policy.language.toLowerCase();
      const apiPayload: UpdatePolicyPayload = {
        title: policy.title,
        body: policy.body,
        language: langCode,
        category: policy.category,
        is_active: !policy.active,
      };
      const updated = await updatePolicyApi(policyId, apiPayload);
      setPolicies((prev) =>
        prev.map((p) => (p.id === id ? mapApiPolicyToFrontend(updated) : p))
      );
      toast.success('Policy status updated.');
    } catch (err: any) {
      const msg = getApiErrorMessage(err) || 'Unable to update policy status. Please try again.';
      toast.error(msg);
    }
  };

  const handleCreateDocument = async (payload: Omit<VoiceDocument, 'id' | 'updatedAt'>) => {
    setDocCreating(true);
    const hospitalId = getHospitalId();
    try {
      const langCode = LANGUAGE_DISPLAY_TO_CODE[payload.language] || payload.language.toLowerCase();
      const apiPayload: CreateDocumentPayload = {
        hospital_id: hospitalId,
        title: payload.title,
        content: payload.content,
        source: payload.source,
        language: langCode,
        is_active: payload.active,
      };
      const created = await createDocumentApi(hospitalId, apiPayload);
      setDocuments((prev) => [mapApiDocumentToFrontend(created), ...prev]);
      toast.success('Document created successfully.');
      return true;
    } catch (err: any) {
      const msg = getApiErrorMessage(err) || 'Unable to create document. Please try again.';
      toast.error(msg);
      return false;
    } finally {
      setDocCreating(false);
    }
  };

  const handleUpdateDocument = async (id: string, payload: Omit<VoiceDocument, 'id' | 'updatedAt'>) => {
    setDocUpdating(true);
    const docId = Number(id);
    try {
      const langCode = LANGUAGE_DISPLAY_TO_CODE[payload.language] || payload.language.toLowerCase();
      const apiPayload: UpdateDocumentPayload = {
        title: payload.title,
        content: payload.content,
        source: payload.source,
        language: langCode,
        is_active: payload.active,
      };
      const updated = await updateDocumentApi(docId, apiPayload);
      setDocuments((prev) =>
        prev.map((doc) => (doc.id === id ? mapApiDocumentToFrontend(updated) : doc))
      );
      toast.success('Document updated successfully.');
      return true;
    } catch (err: any) {
      const msg = getApiErrorMessage(err) || 'Unable to update document. Please try again.';
      toast.error(msg);
      return false;
    } finally {
      setDocUpdating(false);
    }
  };

  const handleToggleDocument = async (id: string) => {
    const doc = documents.find((d) => d.id === id);
    if (!doc) return;

    const docId = Number(id);
    try {
      const langCode = LANGUAGE_DISPLAY_TO_CODE[doc.language] || doc.language.toLowerCase();
      const apiPayload: UpdateDocumentPayload = {
        title: doc.title,
        content: doc.content,
        source: doc.source,
        language: langCode,
        is_active: !doc.active,
      };
      const updated = await updateDocumentApi(docId, apiPayload);
      setDocuments((prev) =>
        prev.map((d) => (d.id === id ? mapApiDocumentToFrontend(updated) : d))
      );
      toast.success('Document status updated.');
    } catch (err: any) {
      const msg = getApiErrorMessage(err) || 'Unable to update document status. Please try again.';
      toast.error(msg);
    }
  };

  const handleUpdateCallbackStatus = (id: string, status: CallbackTicketStatus) => {
    setTickets((prev) => prev.map((ticket) => (ticket.id === id ? { ...ticket, status } : ticket)));
    const message =
      status === 'Completed'
        ? 'Callback ticket marked as completed.'
        : status === 'In Progress'
          ? 'Callback ticket marked as in progress.'
          : status === 'Failed'
            ? 'Callback ticket marked as failed.'
            : 'Callback ticket updated.';
    toast.success(message);
  };

  if (bootLoading) {
    return (
      <div className="space-y-6">
        <VoiceAIPageSkeleton />
      </div>
    );
  }

  return (
    <ResponsiveLayout className="space-y-6 text-left relative pb-8" fullWidth padding="none" noOverflow>
      <header className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 p-5 md:p-6 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-sm">
        <div className="flex items-start gap-3 min-w-0">
          <div className="h-11 w-11 rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-100 dark:border-indigo-800/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Mic size={20} aria-hidden />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl md:text-3xl font-extrabold text-neutral-900 dark:text-neutral-100 tracking-tight">
              Hospital Voice AI
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1 max-w-2xl">
              Manage your hospital&apos;s AI voice communication, knowledge base, analytics and
              callback workflow.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <RefreshButton onRefresh={handleRefresh} loading={refreshing} />
        </div>
      </header>

      <VoiceAIOverview stats={overviewStats} />

      <div className="sticky top-0 z-10 -mx-0">
        <VoiceAISectionNav activeSection={activeSection} onNavigate={setActiveSection} />
      </div>

      {activeSection === 'voice-configuration' && (
        <section id="voice-configuration" className="space-y-4">
          {configLoading ? (
            <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-8 shadow-sm flex flex-col items-center justify-center py-16 space-y-4">
              <Loader2 className="h-8 w-8 text-indigo-600 dark:text-indigo-400 animate-spin" />
              <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400">Loading voice configuration...</p>
            </div>
          ) : configError ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center space-y-3 shadow-sm">
              <div className="flex items-center justify-center gap-2 text-red-700 font-semibold">
                <AlertCircle size={20} />
                <span>Error Loading Configuration</span>
              </div>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-md mx-auto">{configError}</p>
              <Button type="button" onClick={fetchVoiceConfig} variant="outline" className="border-red-200 text-red-700 hover:bg-red-100">
                Retry
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
              {/* Voice Configuration Form Card */}
              <form onSubmit={handleSaveVoiceConfiguration} className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 md:p-6 shadow-sm space-y-5">
                <div className="flex items-center justify-between gap-3 border-b border-neutral-100 dark:border-neutral-800 pb-4">
                  <div>
                    <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">Voice Configuration</h3>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                      {configExists
                        ? 'Update existing telephony and AI voice settings.'
                        : 'Create a new voice configuration for your hospital.'}
                    </p>
                  </div>
                  <Badge
                    className={cn(
                      'border px-2.5 py-1 text-xs font-semibold',
                      formState.is_active
                        ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                        : 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800'
                    )}
                  >
                    {formState.is_active ? 'Active' : 'Inactive'}
                  </Badge>
                </div>

                {saveError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 flex items-center gap-2">
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{saveError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
                  {/* Telephony Provider */}
                  <div>
                    <label htmlFor="telephony_provider" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                      Telephony Provider <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="telephony_provider"
                      value={formState.telephony_provider}
                      onChange={(e) => updateFormField('telephony_provider', e.target.value as any)}
                      className={selectClassNames}
                    >
                      <option value="twilio">Twilio</option>
                      <option value="exotel">Exotel</option>
                    </select>
                    {validationErrors.telephony_provider && (
                      <p className="text-xs text-red-500 mt-1">{validationErrors.telephony_provider}</p>
                    )}
                  </div>

                  {/* Voice Gender */}
                  <div>
                    <label htmlFor="voice_gender" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                      Voice Gender <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="voice_gender"
                      value={formState.voice_gender}
                      onChange={(e) => updateFormField('voice_gender', e.target.value as any)}
                      className={selectClassNames}
                    >
                      <option value="female">Female</option>
                      <option value="male">Male</option>
                      <option value="neutral">Neutral</option>
                    </select>
                    {validationErrors.voice_gender && (
                      <p className="text-xs text-red-500 mt-1">{validationErrors.voice_gender}</p>
                    )}
                  </div>

                  {/* Voice Profile */}
                  <div>
                    <label htmlFor="voice_profile" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                      Voice Profile
                    </label>
                    <select
                      id="voice_profile"
                      value={formState.voice_profile}
                      onChange={(e) => updateFormField('voice_profile', e.target.value)}
                      className={selectClassNames}
                    >
                      {VOICE_PROFILES.map((prof) => (
                        <option key={prof} value={prof}>
                          {prof}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Default Language */}
                  <div>
                    <label htmlFor="default_language" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                      Default Language <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="default_language"
                      value={formState.default_language}
                      onChange={(e) => updateFormField('default_language', e.target.value)}
                      className={selectClassNames}
                    >
                      {VOICE_LANGUAGES.map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
                    </select>
                    {validationErrors.default_language && (
                      <p className="text-xs text-red-500 mt-1">{validationErrors.default_language}</p>
                    )}
                  </div>

                  {/* Reception Number */}
                  <div>
                    <label htmlFor="reception_number" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                      Reception Number
                    </label>
                    <Input
                      id="reception_number"
                      type="tel"
                      placeholder="+1 (555) 019-2834"
                      value={formState.reception_number}
                      onChange={(e) => updateFormField('reception_number', e.target.value)}
                      className={inputClassNames}
                    />
                    {validationErrors.reception_number && (
                      <p className="text-xs text-red-500 mt-1">{validationErrors.reception_number}</p>
                    )}
                  </div>

                  {/* Retry Count */}
                  <div>
                    <label htmlFor="retry_count" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                      Retry Count
                    </label>
                    <Input
                      id="retry_count"
                      type="number"
                      min={0}
                      max={10}
                      value={formState.retry_count}
                      onChange={(e) => updateFormField('retry_count', Math.max(0, Number(e.target.value) || 0))}
                      className={inputClassNames}
                    />
                    {validationErrors.retry_count && (
                      <p className="text-xs text-red-500 mt-1">{validationErrors.retry_count}</p>
                    )}
                  </div>

                  {/* From Number */}
                  <div>
                    <label htmlFor="from_number" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                      From Number
                    </label>
                    <Input
                      id="from_number"
                      type="tel"
                      placeholder="+1 (555) 010-0001"
                      value={formState.from_number}
                      onChange={(e) => updateFormField('from_number', e.target.value)}
                      className={inputClassNames}
                    />
                    {validationErrors.from_number && (
                      <p className="text-xs text-red-500 mt-1">{validationErrors.from_number}</p>
                    )}
                  </div>

                  {/* Inbound DID */}
                  <div>
                    <label htmlFor="inbound_did" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                      Inbound DID
                    </label>
                    <Input
                      id="inbound_did"
                      type="text"
                      placeholder="DID-992019"
                      value={formState.inbound_did}
                      onChange={(e) => updateFormField('inbound_did', e.target.value)}
                      className={inputClassNames}
                    />
                  </div>

                  {/* Exotel Provider Specific Fields */}
                  {formState.telephony_provider === 'exotel' && (
                    <>
                      <div className="md:col-span-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                        <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider">
                          Exotel Credentials
                        </h4>
                      </div>

                      <div>
                        <label htmlFor="exotel_sid" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                          Exotel SID <span className="text-red-500">*</span>
                        </label>
                        <Input
                          id="exotel_sid"
                          type="text"
                          placeholder="EXOTEL_SID_..."
                          value={formState.exotel_sid}
                          onChange={(e) => updateFormField('exotel_sid', e.target.value)}
                          className={inputClassNames}
                        />
                        {validationErrors.exotel_sid && (
                          <p className="text-xs text-red-500 mt-1">{validationErrors.exotel_sid}</p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="exotel_subdomain" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                          Exotel Subdomain <span className="text-red-500">*</span>
                        </label>
                        <Input
                          id="exotel_subdomain"
                          type="text"
                          placeholder="api.exotel.com"
                          value={formState.exotel_subdomain}
                          onChange={(e) => updateFormField('exotel_subdomain', e.target.value)}
                          className={inputClassNames}
                        />
                        {validationErrors.exotel_subdomain && (
                          <p className="text-xs text-red-500 mt-1">{validationErrors.exotel_subdomain}</p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="exotel_api_key" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                          Exotel API Key <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <Input
                            id="exotel_api_key"
                            type={showApiKey ? 'text' : 'password'}
                            value={formState.exotel_api_key}
                            onChange={(e) => updateFormField('exotel_api_key', e.target.value)}
                            className={cn('pr-10', inputClassNames)}
                            autoComplete="off"
                          />
                          <button
                            type="button"
                            onClick={() => setShowApiKey((v) => !v)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:hover:text-neutral-400"
                            aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                          >
                            {showApiKey ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                        {validationErrors.exotel_api_key && (
                          <p className="text-xs text-red-500 mt-1">{validationErrors.exotel_api_key}</p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="exotel_api_token" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                          Exotel API Token <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <Input
                            id="exotel_api_token"
                            type={showApiToken ? 'text' : 'password'}
                            value={formState.exotel_api_token}
                            onChange={(e) => updateFormField('exotel_api_token', e.target.value)}
                            className={cn('pr-10', inputClassNames)}
                            autoComplete="off"
                          />
                          <button
                            type="button"
                            onClick={() => setShowApiToken((v) => !v)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:hover:text-neutral-400"
                            aria-label={showApiToken ? 'Hide API token' : 'Show API token'}
                          >
                            {showApiToken ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                        {validationErrors.exotel_api_token && (
                          <p className="text-xs text-red-500 mt-1">{validationErrors.exotel_api_token}</p>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {/* Active / Inactive Status Toggle */}
                <div className="flex items-center justify-between rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 px-4 py-3">
                  <div>
                    <p className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">Voice Configuration Status</p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">Enable or disable automated voice AI handling</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={formState.is_active}
                    onClick={() => updateFormField('is_active', !formState.is_active)}
                    className={cn(
                      'relative h-7 w-12 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                      formState.is_active ? 'bg-emerald-500' : 'bg-neutral-300'
                    )}
                  >
                    <span
                      className={cn(
                        'absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white dark:bg-neutral-900 shadow transition-transform',
                        formState.is_active && 'translate-x-5'
                      )}
                    />
                  </button>
                </div>

                {/* Save Action Button */}
                <div className="pt-2">
                  <Button
                    type="submit"
                    disabled={configSaving}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 rounded-xl shadow-sm transition-all"
                  >
                    {configSaving ? (
                      <span className="flex items-center justify-center gap-2">
                        <Loader2 size={16} className="animate-spin" />
                        {configExists ? 'Updating...' : 'Creating...'}
                      </span>
                    ) : configExists ? (
                      'Save Changes'
                    ) : (
                      'Create Configuration'
                    )}
                  </Button>
                </div>
              </form>

              {/* Voice Configuration Preview */}
              <VoicePreview config={previewConfig} />
            </div>
          )}
        </section>
      )}

      {activeSection === 'faqs' && (
        <section id="faqs" className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 md:p-6 shadow-sm">
          {faqError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 mb-4 text-sm text-red-700 flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span className="flex-1">{faqError}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fetchFaqs(faqLanguageFilter)}
                className="border-red-200 text-red-700 hover:bg-red-100 shrink-0"
              >
                Retry
              </Button>
            </div>
          )}
          <FAQSection
            faqs={faqs}
            loading={faqLoading}
            creating={faqCreating}
            updating={faqUpdating}
            seeding={faqSeeding}
            updatingId={faqUpdatingId}
            languageFilter={faqLanguageFilter ?? undefined}
            onCreate={handleCreateFAQ}
            onUpdate={handleUpdateFAQ}
            onToggle={handleToggleFAQ}
            onDelete={handleDeleteFAQ}
            onSeed={handleSeedFAQs}
            onLanguageChange={setFaqLanguageFilter}
          />
        </section>
      )}

      {activeSection === 'policies' && (
        <section id="policies" className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 md:p-6 shadow-sm">
          <PolicySection
            policies={policies}
            loading={policyLoading}
            saving={policyCreating || policyUpdating}
            error={policyError}
            languageFilter={policyLanguageFilter}
            onCreate={handleCreatePolicy}
            onUpdate={handleUpdatePolicy}
            onToggle={handleTogglePolicy}
            onLanguageChange={setPolicyLanguageFilter}
            onRetry={() => fetchPolicies(policyLanguageFilter)}
          />
        </section>
      )}

      {activeSection === 'documents' && (
        <section id="documents" className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 md:p-6 shadow-sm">
          <DocumentSection
            documents={documents}
            loading={docLoading}
            saving={docCreating || docUpdating}
            error={docError}
            languageFilter={docLanguageFilter}
            onCreate={handleCreateDocument}
            onUpdate={handleUpdateDocument}
            onToggle={handleToggleDocument}
            onLanguageChange={setDocLanguageFilter}
            onRetry={() => fetchDocuments(docLanguageFilter)}
          />
        </section>
      )}

      {activeSection === 'analytics' && (
        <section id="analytics" className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 md:p-6 shadow-sm overflow-hidden isolate relative">
          <AnalyticsSection
            data={analyticsSummary}
            range={analyticsRange}
            loading={analyticsLoading}
            error={analyticsError}
            onRangeChange={setAnalyticsRange}
            onRetry={() => fetchAnalyticsSummary(analyticsRange)}
          />
        </section>
      )}

      {activeSection === 'callback-tickets' && (
        <section id="callback-tickets" className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 md:p-6 shadow-sm relative z-0">
          <CallbackTickets
            tickets={tickets}
            loading={ticketLoading}
            error={ticketError}
            onRetry={fetchTickets}
            onStatusChange={handleUpdateCallbackStatus}
          />
        </section>
      )}
    </ResponsiveLayout>
  );
}

