import { useEffect, useMemo, useState } from 'react';
import { Loader2, MoreHorizontal, Plus, Search, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import type { VoiceFaq } from '../types';
import { FAQ_LANGUAGE_OPTIONS, LANGUAGE_DISPLAY_TO_CODE } from '../types';
import { FAQDialog } from './FAQDialog';
import { FAQSkeleton } from './VoiceAISkeletons';
import { lightInputClassName, lightSelectClassName } from './lightFormStyles';
import { cn } from '@/lib/utils';

interface FAQSectionProps {
  faqs: VoiceFaq[];
  loading?: boolean;
  creating?: boolean;
  updating?: boolean;
  seeding?: boolean;
  updatingId?: string | null;
  languageFilter?: string;
  onCreate: (faq: Omit<VoiceFaq, 'id' | 'updatedAt'>) => void;
  onUpdate: (id: string, faq: Omit<VoiceFaq, 'id' | 'updatedAt'>) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onSeed: () => void;
  onLanguageChange?: (languageCode: string | null) => void;
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function FAQSection({
  faqs,
  loading,
  creating,
  updating,
  seeding,
  updatingId,
  languageFilter,
  onCreate,
  onUpdate,
  onToggle,
  onDelete,
  onSeed,
  onLanguageChange,
}: FAQSectionProps) {
  const [search, setSearch] = useState('');
  const [language, setLanguage] = useState('All');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<VoiceFaq | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (languageFilter === undefined || languageFilter === null) {
      setLanguage('All');
    } else {
      const display = Object.entries(LANGUAGE_DISPLAY_TO_CODE).find(
        ([, code]) => code === languageFilter
      )?.[0];
      if (display) setLanguage(display);
    }
  }, [languageFilter]);

  const handleLanguageChange = (displayLang: string) => {
    setLanguage(displayLang);
    if (!onLanguageChange) return;
    if (displayLang === 'All') {
      onLanguageChange(null);
    } else {
      const code = LANGUAGE_DISPLAY_TO_CODE[displayLang] || null;
      onLanguageChange(code);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return faqs.filter((faq) => {
      const matchesSearch =
        !q ||
        faq.question.toLowerCase().includes(q) ||
        faq.answer.toLowerCase().includes(q) ||
        faq.tags.some((tag) => tag.toLowerCase().includes(q));
      return matchesSearch;
    });
  }, [faqs, search]);

  if (loading) return <FAQSkeleton />;

  return (
    <section className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900">FAQs</h3>
          <p className="text-sm text-slate-500">
            Knowledge answers used by the hospital Voice AI assistant.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onSeed}
            disabled={seeding}
            className="border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          >
            {seeding ? (
              <Loader2 size={14} className="mr-1.5 animate-spin" />
            ) : (
              <Sparkles size={14} className="mr-1.5" />
            )}
            {seeding ? 'Seeding...' : 'Seed Default FAQs'}
          </Button>
          <Button
            type="button"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
            disabled={creating}
          >
            <Plus size={14} className="mr-1.5" />
            Add FAQ
          </Button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search FAQs by question, answer, or tags"
            className={cn('pl-9 pr-9 bg-slate-50', lightInputClassName)}
            aria-label="Search FAQs"
          />
          {search && (
            <button
              type="button"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
              aria-label="Clear search"
              onClick={() => setSearch('')}
            >
              <X size={14} />
            </button>
          )}
        </div>
        <select
          value={language}
          onChange={(e) => handleLanguageChange(e.target.value)}
          aria-label="Language filter"
          className={lightSelectClassName}
        >
          {FAQ_LANGUAGE_OPTIONS.map((lang) => (
            <option key={lang} value={lang}>
              {lang === 'All' ? 'All Languages' : lang}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
          <h4 className="font-semibold text-slate-900">No FAQs found</h4>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            Your Voice AI knowledge base does not contain any FAQs matching this search.
          </p>
          <div className="flex justify-center gap-2 mt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onSeed}
              disabled={seeding}
              className="border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            >
              {seeding ? (
                <Loader2 size={14} className="mr-1.5 animate-spin" />
              ) : (
                <Sparkles size={14} className="mr-1.5" />
              )}
              Seed Default FAQs
            </Button>
            <Button
              type="button"
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
            >
              Add FAQ
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((faq) => (
            <article
              key={faq.id}
              className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="font-semibold text-slate-900">{faq.question}</h4>
                  <p className="text-sm text-slate-500 mt-1 line-clamp-2">{faq.answer}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Badge className="border border-slate-200 bg-white text-slate-700">
                      {faq.language}
                    </Badge>
                    <Badge className="border border-slate-200 bg-white text-slate-700">
                      {faq.category}
                    </Badge>
                    {faq.tags.map((tag) => (
                      <Badge key={tag} className="border border-slate-200 bg-white text-slate-600">
                        {tag}
                      </Badge>
                    ))}
                    <Badge
                      className={
                        faq.active
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border border-slate-200 bg-white text-slate-600'
                      }
                    >
                      {faq.active ? 'Active' : 'Inactive'}
                    </Badge>
                    <span className="text-xs text-slate-400">
                      Updated {formatDate(faq.updatedAt)}
                    </span>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Actions for ${faq.question}`}
                      disabled={updatingId === faq.id}
                    >
                      {updatingId === faq.id ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <MoreHorizontal size={16} />
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => {
                        setEditing(faq);
                        setDialogOpen(true);
                      }}
                    >
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onToggle(faq.id)}>
                      {faq.active ? 'Deactivate' : 'Activate'}
                    </DropdownMenuItem>
                    <DropdownMenuItem className="text-rose-600" onClick={() => setDeleteId(faq.id)}>
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </article>
          ))}
        </div>
      )}

      <FAQDialog
        open={dialogOpen}
        initial={editing}
        saving={creating || updating}
        onClose={() => {
          setDialogOpen(false);
          setEditing(null);
        }}
        onSave={(payload) => {
          if (payload.id) {
            const { id, ...rest } = payload;
            onUpdate(id, rest);
          } else {
            onCreate(payload);
          }
          setDialogOpen(false);
          setEditing(null);
        }}
      />

      <ConfirmDeleteDialog
        open={Boolean(deleteId)}
        description="This FAQ will be removed from the Voice AI knowledge base."
        itemLabel={faqs.find((f) => f.id === deleteId)?.question}
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) onDelete(deleteId);
          setDeleteId(null);
        }}
      />
    </section>
  );
}
