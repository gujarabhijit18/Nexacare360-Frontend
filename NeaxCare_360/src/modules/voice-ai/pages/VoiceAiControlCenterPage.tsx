import { useEffect, useMemo, useRef, useState } from 'react';
import { Mic } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { useToast } from '@/hooks/useToast';
import {
  AnalyticsSection,
  CallbackTickets,
  DocumentSection,
  FAQSection,
  PolicySection,
  VoiceAIOverview,
  VoiceAIPageSkeleton,
  VoiceAISectionNav,
  VoiceConfigurationForm,
  VoicePreview,
} from '../components';
import {
  analyticsByRange,
  initialCallbackTickets,
  initialDocuments,
  initialFaqs,
  initialOverviewStats,
  initialPolicies,
  initialVoiceConfiguration,
  seedFaqs,
} from '../data';
import type {
  AnalyticsDateRange,
  CallbackTicket,
  CallbackTicketStatus,
  VoiceAiSectionId,
  VoiceConfiguration,
  VoiceDocument,
  VoiceFaq,
  VoicePolicy,
} from '../types';

function nowIso() {
  return new Date().toISOString();
}

function createId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export function VoiceAiControlCenterPage() {
  const { toast } = useToast();
  const [bootLoading, setBootLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<VoiceAiSectionId>('voice-configuration');
  const [savedConfig, setSavedConfig] = useState<VoiceConfiguration>(initialVoiceConfiguration);
  const [draftConfig, setDraftConfig] = useState<VoiceConfiguration>(initialVoiceConfiguration);
  const [faqs, setFaqs] = useState<VoiceFaq[]>(initialFaqs);
  const [policies, setPolicies] = useState<VoicePolicy[]>(initialPolicies);
  const [documents, setDocuments] = useState<VoiceDocument[]>(initialDocuments);
  const [tickets, setTickets] = useState<CallbackTicket[]>(initialCallbackTickets);
  const [refreshing, setRefreshing] = useState(false);
  const [analyticsRange, setAnalyticsRange] = useState<AnalyticsDateRange>('30d');

  const handleRefresh = async () => {
    setRefreshing(true);
    await new Promise((resolve) => setTimeout(resolve, 600));
    setFaqs(initialFaqs);
    setPolicies(initialPolicies);
    setDocuments(initialDocuments);
    setTickets(initialCallbackTickets);
    setRefreshing(false);
    toast.success('Voice AI Control Center data refreshed');
  };

  const sectionRefs = useRef<Record<VoiceAiSectionId, HTMLElement | null>>({
    'voice-configuration': null,
    faqs: null,
    policies: null,
    documents: null,
    analytics: null,
    'callback-tickets': null,
  });

  useEffect(() => {
    const t = window.setTimeout(() => setBootLoading(false), 350);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible?.target?.id) return;
        setActiveSection(visible.target.id as VoiceAiSectionId);
      },
      { rootMargin: '-15% 0px -60% 0px', threshold: [0.1, 0.25, 0.5] }
    );

    Object.values(sectionRefs.current).forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [bootLoading]);

  const isDirty = useMemo(
    () => JSON.stringify(draftConfig) !== JSON.stringify(savedConfig),
    [draftConfig, savedConfig]
  );

  const overviewStats = useMemo(
    () => ({
      ...initialOverviewStats,
      aiStatus: savedConfig.aiStatus,
      provider: savedConfig.provider,
      defaultLanguage: savedConfig.defaultLanguage,
      receptionNumber: savedConfig.receptionNumber,
    }),
    [savedConfig]
  );

  const analyticsData = useMemo(() => {
    const key = analyticsRange === 'custom' ? '30d' : analyticsRange;
    return analyticsByRange[key];
  }, [analyticsRange]);

  const scrollToSection = (id: VoiceAiSectionId) => {
    setActiveSection(id);
    sectionRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // TODO: Replace with Voice AI API integration
  const handleSaveVoiceConfiguration = () => {
    setSavedConfig(draftConfig);
    toast.success('Voice configuration saved successfully.');
  };

  const handleDiscardVoiceConfiguration = () => {
    setDraftConfig(savedConfig);
  };

  // TODO: Replace with Voice AI API integration
  const handleCreateFAQ = (payload: Omit<VoiceFaq, 'id' | 'updatedAt'>) => {
    setFaqs((prev) => [{ ...payload, id: createId('faq'), updatedAt: nowIso() }, ...prev]);
    toast.success('FAQ created successfully.');
  };

  // TODO: Replace with Voice AI API integration
  const handleUpdateFAQ = (id: string, payload: Omit<VoiceFaq, 'id' | 'updatedAt'>) => {
    setFaqs((prev) =>
      prev.map((faq) => (faq.id === id ? { ...faq, ...payload, updatedAt: nowIso() } : faq))
    );
    toast.success('FAQ updated successfully.');
  };

  const handleToggleFAQ = (id: string) => {
    setFaqs((prev) =>
      prev.map((faq) =>
        faq.id === id ? { ...faq, active: !faq.active, updatedAt: nowIso() } : faq
      )
    );
    toast.success('FAQ status updated.');
  };

  // TODO: Replace with Voice AI API integration
  const handleDeleteFAQ = (id: string) => {
    setFaqs((prev) => prev.filter((faq) => faq.id !== id));
    toast.success('FAQ deleted successfully.');
  };

  const handleSeedFAQs = () => {
    setFaqs((prev) => {
      const existingQuestions = new Set(prev.map((f) => f.question));
      const toAdd = seedFaqs.filter((f) => !existingQuestions.has(f.question));
      return [...toAdd, ...prev];
    });
    toast.success('Seed FAQs added to knowledge base.');
  };

  // TODO: Replace with Voice AI API integration
  const handleCreatePolicy = (payload: Omit<VoicePolicy, 'id' | 'updatedAt'>) => {
    setPolicies((prev) => [{ ...payload, id: createId('pol'), updatedAt: nowIso() }, ...prev]);
    toast.success('Policy created successfully.');
  };

  // TODO: Replace with Voice AI API integration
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

  // TODO: Replace with Voice AI API integration
  const handleCreateDocument = (payload: Omit<VoiceDocument, 'id' | 'updatedAt'>) => {
    setDocuments((prev) => [{ ...payload, id: createId('doc'), updatedAt: nowIso() }, ...prev]);
    toast.success('Document created successfully.');
  };

  // TODO: Replace with Voice AI API integration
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

  // TODO: Replace with Voice AI API integration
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
    <div className="space-y-6 text-left relative pb-8">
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
          <RefreshButton
            onRefresh={handleRefresh}
            loading={refreshing}
          />
        </div>
      </header>

      <VoiceAIOverview stats={overviewStats} />

      <div className="sticky top-0 z-10 -mx-0">
        <VoiceAISectionNav activeSection={activeSection} onNavigate={scrollToSection} />
      </div>

      <section
        id="voice-configuration"
        ref={(el) => {
          sectionRefs.current['voice-configuration'] = el;
        }}
        className="scroll-mt-20 space-y-4"
      >
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
          <VoiceConfigurationForm value={draftConfig} onChange={setDraftConfig} />
          <VoicePreview config={draftConfig} />
        </div>

        {isDirty && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-slate-900">Unsaved changes</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Voice configuration has been modified.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDiscardVoiceConfiguration}
                  className="border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                >
                  Discard
                </Button>
                <Button type="button" onClick={handleSaveVoiceConfiguration}>
                  Save Changes
                </Button>
              </div>
            </div>
          </div>
        )}
      </section>

      <section
        id="faqs"
        ref={(el) => {
          sectionRefs.current.faqs = el;
        }}
        className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-4 md:p-6 shadow-sm"
      >
        <FAQSection
          faqs={faqs}
          onCreate={handleCreateFAQ}
          onUpdate={handleUpdateFAQ}
          onToggle={handleToggleFAQ}
          onDelete={handleDeleteFAQ}
          onSeed={handleSeedFAQs}
        />
      </section>

      <section
        id="policies"
        ref={(el) => {
          sectionRefs.current.policies = el;
        }}
        className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-4 md:p-6 shadow-sm"
      >
        <PolicySection
          policies={policies}
          onCreate={handleCreatePolicy}
          onUpdate={handleUpdatePolicy}
          onToggle={handleTogglePolicy}
          onDelete={handleDeletePolicy}
        />
      </section>

      <section
        id="documents"
        ref={(el) => {
          sectionRefs.current.documents = el;
        }}
        className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-4 md:p-6 shadow-sm"
      >
        <DocumentSection
          documents={documents}
          onCreate={handleCreateDocument}
          onUpdate={handleUpdateDocument}
          onToggle={handleToggleDocument}
          onDelete={handleDeleteDocument}
        />
      </section>

      <section
        id="analytics"
        ref={(el) => {
          sectionRefs.current.analytics = el;
        }}
        className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-4 md:p-6 shadow-sm overflow-hidden isolate relative"
      >
        <AnalyticsSection
          data={analyticsData}
          range={analyticsRange}
          onRangeChange={setAnalyticsRange}
        />
      </section>

      <section
        id="callback-tickets"
        ref={(el) => {
          sectionRefs.current['callback-tickets'] = el;
        }}
        className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-4 md:p-6 shadow-sm relative z-0"
      >
        <CallbackTickets tickets={tickets} onStatusChange={handleUpdateCallbackStatus} />
      </section>
    </div>
  );
}
