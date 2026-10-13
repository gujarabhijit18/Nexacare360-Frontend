import { useEffect, useMemo, useState } from 'react';
import { Loader2, MoreHorizontal, Plus, Search, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Pagination } from '@/components/ui/Pagination';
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
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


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
  if (!value) return 'N/A';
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
  const [currentPage, setCurrentPage] = useState(1);

  const PAGE_SIZE = 10;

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
    setCurrentPage(1);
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

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1;
  const paginatedFaqs = useMemo(() => {
    return filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  }, [filtered, currentPage]);

  if (loading) return <FAQSkeleton />;

  return (
    <section className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">FAQs</h3>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Knowledge answers used by the hospital Voice AI assistant.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onSeed}
            disabled={seeding}
            className="border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800"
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
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search FAQs by question, answer, or tags"
            className={cn('pl-9 pr-9 bg-neutral-50 dark:bg-neutral-800', lightInputClassName)}
            aria-label="Search FAQs"
          />
          {search && (
            <button
              type="button"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300"
              aria-label="Clear search"
              onClick={() => {
                setSearch('');
                setCurrentPage(1);
              }}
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

      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] table-auto text-xs text-left">
            <thead>
              <tr className="uppercase text-neutral-400 dark:text-neutral-500 font-extrabold tracking-wider border-b border-neutral-100 dark:border-neutral-800 pb-2">
                <th className="pb-3 pr-2 text-center w-12">Sr No.</th>
                <th className="pb-3 pr-2 min-w-[200px]">Question</th>
                <th className="pb-3 pr-2 min-w-[260px]">Answer</th>
                <th className="pb-3 pr-2">Language</th>
                <th className="pb-3 pr-2">Tags</th>
                <th className="pb-3 pr-2">Status</th>
                <th className="pb-3 pr-2 whitespace-nowrap">Updated At</th>
                <th className="pb-3 pr-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-neutral-400 dark:text-neutral-500">
                    No FAQs found. Click "Add FAQ" or "Seed Default FAQs" to populate records.
                  </td>
                </tr>
              ) : (
                paginatedFaqs.map((faq, index) => {
                  const srNo = (currentPage - 1) * PAGE_SIZE + index + 1;
                  return (
                    <tr key={faq.id} className="border-b border-neutral-50 hover:bg-neutral-50/50 dark:hover:bg-neutral-800/50">
                      <td className="py-3.5 pr-2 text-center font-bold text-neutral-500 dark:text-neutral-400">
                        {srNo}
                      </td>
                      <td className="py-3.5 pr-2 font-bold text-neutral-900 dark:text-neutral-100">
                        <div className="line-clamp-2">{faq.question}</div>
                      </td>
                      <td className="py-3.5 pr-2 text-neutral-600 dark:text-neutral-400 font-medium">
                        <div className="line-clamp-2" title={faq.answer}>{faq.answer}</div>
                      </td>
                      <td className="py-3.5 pr-2 whitespace-nowrap">
                        <Badge className="border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-semibold">
                          {faq.language}
                        </Badge>
                      </td>
                      <td className="py-3.5 pr-2">
                        <div className="flex flex-wrap gap-1 max-w-[160px]">
                          {faq.tags.length > 0 ? (
                            faq.tags.map((tag) => (
                              <Badge key={tag} className="border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 text-[10px] px-1.5 py-0">
                                {tag}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-neutral-400 dark:text-neutral-500 italic">None</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 pr-2 whitespace-nowrap">
                        <Badge
                          className={
                            faq.active
                              ? 'border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 font-semibold'
                              : 'border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 font-semibold'
                          }
                        >
                          {faq.active ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="py-3.5 pr-2 whitespace-nowrap text-neutral-500 dark:text-neutral-400 font-medium">
                        {formatDate(faq.updatedAt)}
                      </td>
                      <td className="py-3.5 pr-2 text-right">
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
                            <DropdownMenuItem className="text-rose-600 dark:text-rose-400" onClick={() => setDeleteId(faq.id)}>
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {filtered.length > 0 && (
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={PAGE_SIZE}
            onPageChange={(nextPage) => setCurrentPage(nextPage)}
            className="mt-4 pt-4 border-t border-neutral-100 dark:border-neutral-800"
          />
        )}
      </div>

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
