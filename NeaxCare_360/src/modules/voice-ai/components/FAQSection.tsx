import { useMemo, useState } from 'react';
import { MoreHorizontal, Plus, Search, Sparkles, X } from 'lucide-react';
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
import { VOICE_LANGUAGES } from '../data';
import { FAQDialog } from './FAQDialog';
import { FAQSkeleton } from './VoiceAISkeletons';
import { lightInputClassName, lightSelectClassName } from './lightFormStyles';
import { cn } from '@/lib/utils';

interface FAQSectionProps {
  faqs: VoiceFaq[];
  loading?: boolean;
  onCreate: (faq: Omit<VoiceFaq, 'id' | 'updatedAt'>) => void;
  onUpdate: (id: string, faq: Omit<VoiceFaq, 'id' | 'updatedAt'>) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onSeed: () => void;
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
  onCreate,
  onUpdate,
  onToggle,
  onDelete,
  onSeed,
}: FAQSectionProps) {
  const [search, setSearch] = useState('');
  const [language, setLanguage] = useState('All');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<VoiceFaq | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return faqs.filter((faq) => {
      const matchesLang = language === 'All' || faq.language === language;
      const matchesSearch =
        !q ||
        faq.question.toLowerCase().includes(q) ||
        faq.answer.toLowerCase().includes(q) ||
        faq.tags.some((tag) => tag.toLowerCase().includes(q));
      return matchesLang && matchesSearch;
    });
  }, [faqs, search, language]);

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
          <Button type="button" variant="outline" onClick={onSeed} className="border-slate-300 bg-white text-slate-700 hover:bg-slate-50">
            <Sparkles size={14} className="mr-1.5" />
            Seed FAQs
          </Button>
          <Button
            type="button"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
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
            placeholder="Search FAQs"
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
          onChange={(e) => setLanguage(e.target.value)}
          aria-label="Language filter"
          className={lightSelectClassName}
        >
          <option value="All">All languages</option>
          {VOICE_LANGUAGES.map((lang) => (
            <option key={lang} value={lang}>
              {lang}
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
          <Button
            type="button"
            className="mt-4"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            Add FAQ
          </Button>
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
                    <Badge className="border border-slate-200 bg-white text-slate-700">{faq.language}</Badge>
                    <Badge className="border border-slate-200 bg-white text-slate-700">{faq.category}</Badge>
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
                    <span className="text-xs text-slate-400">Updated {formatDate(faq.updatedAt)}</span>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="icon" aria-label={`Actions for ${faq.question}`}>
                      <MoreHorizontal size={16} />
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
