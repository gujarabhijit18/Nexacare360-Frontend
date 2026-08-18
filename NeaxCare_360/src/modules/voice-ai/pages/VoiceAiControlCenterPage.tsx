import { useCallback, useEffect, useMemo, useState } from 'react';
import { Mic, Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react';
import api, { getApiErrorMessage } from '@/api/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { useToast } from '@/hooks/useToast';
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
  createFaqApi,
  listFaqsApi,
  seedFaqsApi,
  updateFaqApi,
} from '../api/voiceAiApi';
import type {
  AnalyticsDateRange,
  CallbackTicket,
  CallbackTicketStatus,
  CreateFaqPayload,
  UpdateFaqPayload,
  VoiceAiSectionId,
  VoiceConfiguration,
  VoiceDocument,
  VoiceFaq,
  VoiceFaqApiResponse,
  VoicePolicy,
} from '../types';
import { API_LANGUAGE_CODES } from '../types';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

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

/**
 * Get current hospital_id dynamically from session / JWT context.
 * Prioritizes active JWT access token claims so URL hospital_id matches the Bearer token scope.
 */
function getHospitalId(): number {
  // 1. FIRST Priority: Active JWT access token payload claims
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
          if (payload.user_id && !isNaN(Number(payload.user_id)) && Number(payload.user_id) > 0) {
            return Number(payload.user_id);
          }
          if (payload.sub && !isNaN(Number(payload.sub)) && Number(payload.sub) > 0) {
            return Number(payload.sub);
          }
        }
      }
    }
  } catch (e) {
    // Ignore JWT decode error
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
      if (u?.id && !isNaN(Number(u.id)) && Number(u.id) > 0) {
        return Number(u.id);
      }
    }
  } catch (e) {
    // Ignore session parse error
  }

  // 3. THIRD Priority: Explicit standalone hospital_id in localStorage
  const stored = localStorage.getItem('hospital_id') || localStorage.getItem('hospitalId');
  if (stored && !isNaN(Number(stored)) && Number(stored) > 0) {
    return Number(stored);
  }

  return 1;
}

// API Service Layer Functions
async function getVoiceConfigApi(hospitalId: number) {
  const res = await api.get(`/voice/hospitals/${hospitalId}/voice-config`);
  return res.data;
}

async function createVoiceConfigApi(hospitalId: number, payload: Record<string, any>) {
  const res = await api.post(`/voice/hospitals/${hospitalId}/voice-config`, {
    hospital_id: hospitalId,
    ...payload,
  });
  return res.data;
}

async function updateVoiceConfigApi(hospitalId: number, payload: Record<string, any>) {
  const res = await api.put(`/voice/hospitals/${hospitalId}/voice-config`, payload);
  return res.data;
}

interface VoiceConfigFormData {
  telephony_provider: 'twilio' | 'exotel';
  voice_gender: 'female' | 'male' | 'neutral';
  voice_profile: string;
  default_language: string;
  reception_number: string;
  retry_count: number;
  from_number: string;
  inbound_did: string;
  exotel_sid: string;
  exotel_api_key: string;
  exotel_api_token: string;
  exotel_subdomain: string;
  is_active: boolean;
}

const defaultFormState: VoiceConfigFormData = {
  telephony_provider: 'twilio',
  voice_gender: 'female',
  voice_profile: 'Professional Female',
  default_language: 'en',
  reception_number: '',
  retry_count: 3,
  from_number: '',
  inbound_did: '',
  exotel_sid: '',
  exotel_api_key: '',
  exotel_api_token: '',
  exotel_subdomain: '',
  is_active: true,
};

const inputClassNames =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all';
const selectClassNames =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all';

export function VoiceAiControlCenterPage() {
  const { toast } = useToast();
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
  const [policies, setPolicies] = useState<VoicePolicy[]>(initialPolicies);
  const [documents, setDocuments] = useState<VoiceDocument[]>(initialDocuments);
  const [tickets, setTickets] = useState<CallbackTicket[]>(initialCallbackTickets);
  const [refreshing, setRefreshing] = useState(false);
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
      const res = await getVoiceConfigApi(hospitalId);
      const data = res?.data || res;
      if (data && (data.id || data.telephony_provider)) {
        setConfigExists(true);
        setFormState({
          telephony_provider: (data.telephony_provider || 'twilio').toLowerCase() as any,
          voice_gender: (data.voice_gender || 'female').toLowerCase() as any,
          voice_profile: data.voice_profile || 'Professional Female',
          default_language: data.default_language || 'en',
          reception_number: data.reception_number || '',
          retry_count: typeof data.retry_count === 'number' ? data.retry_count : 3,
          from_number: data.from_number || '',
          inbound_did: data.inbound_did || '',
          exotel_sid: data.exotel_sid || '',
          exotel_api_key: data.exotel_api_key || '',
          exotel_api_token: data.exotel_api_token || '',
          exotel_subdomain: data.exotel_subdomain || '',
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

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchVoiceConfig();
    if (activeSection === 'faqs') {
      await fetchFaqs(faqLanguageFilter);
    }
    setPolicies(initialPolicies);
    setDocuments(initialDocuments);
    setTickets(initialCallbackTickets);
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

    const payload: Record<string, any> = {
      telephony_provider: formState.telephony_provider,
      voice_gender: formState.voice_gender,
      voice_profile: formState.voice_profile,
      default_language: formState.default_language,
      reception_number: formState.reception_number,
      retry_count: Number(formState.retry_count) || 0,
      from_number: formState.from_number,
      inbound_did: formState.inbound_did,
      exotel_sid: formState.telephony_provider === 'exotel' ? formState.exotel_sid : '',
      exotel_api_key: formState.telephony_provider === 'exotel' ? formState.exotel_api_key : '',
      exotel_api_token: formState.telephony_provider === 'exotel' ? formState.exotel_api_token : '',
      exotel_subdomain: formState.telephony_provider === 'exotel' ? formState.exotel_subdomain : '',
      is_active: formState.is_active,
    };

    try {
      let res: any;
      if (configExists) {
        // PUT Endpoint
        res = await updateVoiceConfigApi(hospitalId, payload);
      } else {
        // POST Endpoint
        res = await createVoiceConfigApi(hospitalId, payload);
      }

      const savedData = res?.data || res;
      if (savedData) {
        setConfigExists(true);
        setFormState({
          telephony_provider: (savedData.telephony_provider || formState.telephony_provider).toLowerCase() as any,
          voice_gender: (savedData.voice_gender || formState.voice_gender).toLowerCase() as any,
          voice_profile: savedData.voice_profile ?? formState.voice_profile,
          default_language: savedData.default_language ?? formState.default_language,
          reception_number: savedData.reception_number ?? formState.reception_number,
          retry_count: typeof savedData.retry_count === 'number' ? savedData.retry_count : formState.retry_count,
          from_number: savedData.from_number ?? formState.from_number,
          inbound_did: savedData.inbound_did ?? formState.inbound_did,
          exotel_sid: savedData.exotel_sid ?? formState.exotel_sid,
          exotel_api_key: savedData.exotel_api_key ?? formState.exotel_api_key,
          exotel_api_token: savedData.exotel_api_token ?? formState.exotel_api_token,
          exotel_subdomain: savedData.exotel_subdomain ?? formState.exotel_subdomain,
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

  const handleCreatePolicy = (payload: Omit<VoicePolicy, 'id' | 'updatedAt'>) => {
    setPolicies((prev) => [{ ...payload, id: createId('pol'), updatedAt: nowIso() }, ...prev]);
    toast.success('Policy created successfully.');
  };

  const handleUpdatePolicy = (id: string, payload: Omit<VoicePolicy, 'id' | 'updatedAt'>) => {
    setPolicies((prev) =>
      prev.map((policy) =>
        policy.id === id ? { ...policy, ...payload, updatedAt: nowIso() } : policy
      )
    );
    toast.success('Policy updated successfully.');
  };

  const handleTogglePolicy = (id: string) => {
    setPolicies((prev) =>
      prev.map((policy) =>
        policy.id === id ? { ...policy, active: !policy.active, updatedAt: nowIso() } : policy
      )
    );
    toast.success('Policy status updated.');
  };

  const handleDeletePolicy = (id: string) => {
    setPolicies((prev) => prev.filter((policy) => policy.id !== id));
    toast.success('Policy deleted successfully.');
  };

  const handleCreateDocument = (payload: Omit<VoiceDocument, 'id' | 'updatedAt'>) => {
    setDocuments((prev) => [{ ...payload, id: createId('doc'), updatedAt: nowIso() }, ...prev]);
    toast.success('Document created successfully.');
  };

  const handleUpdateDocument = (id: string, payload: Omit<VoiceDocument, 'id' | 'updatedAt'>) => {
    setDocuments((prev) =>
      prev.map((doc) => (doc.id === id ? { ...doc, ...payload, updatedAt: nowIso() } : doc))
    );
    toast.success('Document updated successfully.');
  };

  const handleToggleDocument = (id: string) => {
    setDocuments((prev) =>
      prev.map((doc) =>
        doc.id === id ? { ...doc, active: !doc.active, updatedAt: nowIso() } : doc
      )
    );
    toast.success('Document status updated.');
  };

  const handleDeleteDocument = (id: string) => {
    setDocuments((prev) => prev.filter((doc) => doc.id !== id));
    toast.success('Document deleted successfully.');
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
      <header className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 p-5 md:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm">
        <div className="flex items-start gap-3 min-w-0">
          <div className="h-11 w-11 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
            <Mic size={20} aria-hidden />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
              Hospital Voice AI
            </h1>
            <p className="text-sm text-slate-500 mt-1 max-w-2xl">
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
            <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm flex flex-col items-center justify-center py-16 space-y-4">
              <Loader2 className="h-8 w-8 text-indigo-600 animate-spin" />
              <p className="text-sm font-medium text-slate-600">Loading voice configuration...</p>
            </div>
          ) : configError ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center space-y-3 shadow-sm">
              <div className="flex items-center justify-center gap-2 text-red-700 font-semibold">
                <AlertCircle size={20} />
                <span>Error Loading Configuration</span>
              </div>
              <p className="text-sm text-slate-600 max-w-md mx-auto">{configError}</p>
              <Button type="button" onClick={fetchVoiceConfig} variant="outline" className="border-red-200 text-red-700 hover:bg-red-100">
                Retry
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
              {/* Voice Configuration Form Card */}
              <form onSubmit={handleSaveVoiceConfiguration} className="rounded-2xl border border-slate-200 bg-white p-5 md:p-6 shadow-sm space-y-5">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">Voice Configuration</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {configExists
                        ? 'Update existing telephony and AI voice settings.'
                        : 'Create a new voice configuration for your hospital.'}
                    </p>
                  </div>
                  <Badge
                    className={cn(
                      'border px-2.5 py-1 text-xs font-semibold',
                      formState.is_active
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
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
                    <label htmlFor="telephony_provider" className="block text-xs font-semibold text-slate-700 mb-1">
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
                    <label htmlFor="voice_gender" className="block text-xs font-semibold text-slate-700 mb-1">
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
                    <label htmlFor="voice_profile" className="block text-xs font-semibold text-slate-700 mb-1">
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
                    <label htmlFor="default_language" className="block text-xs font-semibold text-slate-700 mb-1">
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
                    <label htmlFor="reception_number" className="block text-xs font-semibold text-slate-700 mb-1">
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
                    <label htmlFor="retry_count" className="block text-xs font-semibold text-slate-700 mb-1">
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
                    <label htmlFor="from_number" className="block text-xs font-semibold text-slate-700 mb-1">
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
                    <label htmlFor="inbound_did" className="block text-xs font-semibold text-slate-700 mb-1">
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
                      <div className="md:col-span-2 pt-2 border-t border-slate-100">
                        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                          Exotel Credentials
                        </h4>
                      </div>

                      <div>
                        <label htmlFor="exotel_sid" className="block text-xs font-semibold text-slate-700 mb-1">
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
                        <label htmlFor="exotel_subdomain" className="block text-xs font-semibold text-slate-700 mb-1">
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
                        <label htmlFor="exotel_api_key" className="block text-xs font-semibold text-slate-700 mb-1">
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
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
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
                        <label htmlFor="exotel_api_token" className="block text-xs font-semibold text-slate-700 mb-1">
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
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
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
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-900">Voice Configuration Status</p>
                    <p className="text-xs text-slate-500">Enable or disable automated voice AI handling</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={formState.is_active}
                    onClick={() => updateFormField('is_active', !formState.is_active)}
                    className={cn(
                      'relative h-7 w-12 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                      formState.is_active ? 'bg-emerald-500' : 'bg-slate-300'
                    )}
                  >
                    <span
                      className={cn(
                        'absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform',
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
                        Saving...
                      </span>
                    ) : configExists ? (
                      'Update Voice Configuration'
                    ) : (
                      'Create Voice Configuration'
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
        <section id="faqs" className="rounded-2xl border border-slate-200 bg-white p-4 md:p-6 shadow-sm">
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
        <section id="policies" className="rounded-2xl border border-slate-200 bg-white p-4 md:p-6 shadow-sm">
          <PolicySection
            policies={policies}
            onCreate={handleCreatePolicy}
            onUpdate={handleUpdatePolicy}
            onToggle={handleTogglePolicy}
            onDelete={handleDeletePolicy}
          />
        </section>
      )}

      {activeSection === 'documents' && (
        <section id="documents" className="rounded-2xl border border-slate-200 bg-white p-4 md:p-6 shadow-sm">
          <DocumentSection
            documents={documents}
            onCreate={handleCreateDocument}
            onUpdate={handleUpdateDocument}
            onToggle={handleToggleDocument}
            onDelete={handleDeleteDocument}
          />
        </section>
      )}

      {activeSection === 'analytics' && (
        <section id="analytics" className="rounded-2xl border border-slate-200 bg-white p-4 md:p-6 shadow-sm overflow-hidden isolate relative">
          <AnalyticsSection
            data={analyticsData}
            range={analyticsRange}
            onRangeChange={setAnalyticsRange}
          />
        </section>
      )}

      {activeSection === 'callback-tickets' && (
        <section id="callback-tickets" className="rounded-2xl border border-slate-200 bg-white p-4 md:p-6 shadow-sm relative z-0">
          <CallbackTickets tickets={tickets} onStatusChange={handleUpdateCallbackStatus} />
        </section>
      )}
    </ResponsiveLayout>
  );
}

