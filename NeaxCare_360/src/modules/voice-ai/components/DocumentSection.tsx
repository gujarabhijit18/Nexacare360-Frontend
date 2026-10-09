import { useMemo, useState } from 'react';
import { AlertCircle, FileText, MoreHorizontal, Plus, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { VoiceDocument } from '../types';
import { DOCUMENT_SOURCES, VOICE_LANGUAGES } from '../data';
import { DocumentDialog } from './DocumentDialog';
import { DocumentSkeleton } from './VoiceAISkeletons';
import { lightInputClassName, lightSelectClassName } from './lightFormStyles';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface DocumentSectionProps {
  documents: VoiceDocument[];
  loading?: boolean;
  saving?: boolean;
  error?: string | null;
  languageFilter?: string | null;
  onCreate: (doc: Omit<VoiceDocument, 'id' | 'updatedAt'>) => Promise<boolean | void>;
  onUpdate: (id: string, doc: Omit<VoiceDocument, 'id' | 'updatedAt'>) => Promise<boolean | void>;
  onToggle: (id: string) => void;
  onLanguageChange?: (language: string | null) => void;
  onRetry?: () => void;
}

function formatDate(value: string) {
  if (!value) return '';
  const date = new Date(value);
  if (isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function DocumentSection({
  documents,
  loading,
  saving,
  error,
  languageFilter,
  onCreate,
  onUpdate,
  onToggle,
  onLanguageChange,
  onRetry,
}: DocumentSectionProps) {
  const [search, setSearch] = useState('');
  const [source, setSource] = useState('All');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<VoiceDocument | null>(null);
  const [viewing, setViewing] = useState<VoiceDocument | null>(null);

  const selectedLanguage = languageFilter ?? 'All';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((doc) => {
      const matchesLanguage = selectedLanguage === 'All' || doc.language === selectedLanguage;
      const matchesSource = source === 'All' || doc.source === source;
      const matchesSearch =
        !q ||
        doc.title.toLowerCase().includes(q) ||
        doc.content.toLowerCase().includes(q) ||
        doc.source.toLowerCase().includes(q);
      return matchesLanguage && matchesSource && matchesSearch;
    });
  }, [documents, search, selectedLanguage, source]);

  if (loading) return <DocumentSkeleton />;

  return (
    <section className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">Documents</h3>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Manage documents and knowledge content used by Voice AI
          </p>
        </div>
        <Button
          type="button"
          className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl"
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
        >
          <Plus size={14} className="mr-1.5" />
          Add Document
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-center gap-2">
          <AlertCircle size={16} className="shrink-0" />
          <span className="flex-1">{error}</span>
          {onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRetry}
              className="border-red-200 text-red-700 hover:bg-red-100 shrink-0"
            >
              Retry
            </Button>
          )}
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search documents..."
            className={`pl-9 pr-9 bg-neutral-50 dark:bg-neutral-800 ${lightInputClassName}`}
            aria-label="Search documents"
          />
          {search && (
            <button
              type="button"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-neutral-400 dark:text-neutral-500"
              aria-label="Clear search"
              onClick={() => setSearch('')}
            >
              <X size={14} />
            </button>
          )}
        </div>
        <select
          value={selectedLanguage}
          onChange={(e) => {
            const val = e.target.value;
            if (onLanguageChange) {
              onLanguageChange(val === 'All' ? null : val);
            }
          }}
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
        <select
          value={source}
          onChange={(e) => setSource(e.target.value)}
          aria-label="Source filter"
          className={lightSelectClassName}
        >
          <option value="All">All sources</option>
          {DOCUMENT_SOURCES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 p-10 text-center space-y-2">
          <h4 className="font-semibold text-neutral-900 dark:text-neutral-100">No documents found</h4>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-md mx-auto">
            Add your first Voice AI document to get started.
          </p>
          <Button
            type="button"
            className="mt-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus size={14} className="mr-1.5" />
            Add Document
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((doc) => (
            <article
              key={doc.id}
              className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 p-4 flex gap-3"
            >
              <div className="h-11 w-11 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
                <FileText size={18} aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-bold text-neutral-900 dark:text-neutral-100 text-base">{doc.title}</h4>
                    <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1 line-clamp-2 leading-relaxed">
                      {doc.content}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2 items-center">
                      <Badge variant="secondary" className="bg-neutral-200/70 text-neutral-700 dark:text-neutral-300 font-medium">
                        Source: {doc.source}
                      </Badge>
                      <Badge variant="secondary" className="bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 font-medium border border-indigo-100 dark:border-indigo-800/60">
                        Language: {doc.language}
                      </Badge>
                      <Badge
                        className={
                          doc.active
                            ? 'bg-emerald-100 text-emerald-800 font-semibold'
                            : 'bg-neutral-200 text-neutral-600 dark:text-neutral-400 font-semibold'
                        }
                      >
                        {doc.active ? 'Active' : 'Inactive'}
                      </Badge>
                      <span className="text-xs text-neutral-400 dark:text-neutral-500 ml-auto">Created: {formatDate(doc.updatedAt)}</span>
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button type="button" variant="ghost" size="icon" aria-label={`Actions for ${doc.title}`}>
                        <MoreHorizontal size={16} />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setViewing(doc)}>View</DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          setEditing(doc);
                          setDialogOpen(true);
                        }}
                      >
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => onToggle(doc.id)}>
                        {doc.active ? 'Deactivate' : 'Activate'}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <DocumentDialog
        open={dialogOpen}
        initial={editing}
        loading={saving}
        onClose={() => {
          setDialogOpen(false);
          setEditing(null);
        }}
        onSave={async (payload) => {
          let success: boolean | void = false;
          if (payload.id) {
            const { id, ...rest } = payload;
            success = await onUpdate(id, rest);
          } else {
            success = await onCreate(payload);
          }
          if (success !== false) {
            setDialogOpen(false);
            setEditing(null);
          }
        }}
      />

      <Dialog open={Boolean(viewing)} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="max-w-[min(42rem,calc(100vw-1.5rem))] max-h-[85vh] overflow-y-auto bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 border-neutral-200 dark:border-neutral-800">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-neutral-900 dark:text-neutral-100">{viewing?.title}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="flex flex-wrap gap-2 text-xs">
              <Badge variant="secondary" className="bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">Source: {viewing?.source}</Badge>
              <Badge variant="secondary" className="bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400">Language: {viewing?.language}</Badge>
              <Badge className={viewing?.active ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-200 text-neutral-600 dark:text-neutral-400'}>
                {viewing?.active ? 'Active' : 'Inactive'}
              </Badge>
              <span className="text-neutral-400 dark:text-neutral-500 self-center ml-auto">Created: {viewing?.updatedAt ? formatDate(viewing.updatedAt) : ''}</span>
            </div>
            <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3">
              <h5 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-2">Content</h5>
              <div className="bg-neutral-50 dark:bg-neutral-800 p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 max-h-[60vh] overflow-y-auto">
                <p className="text-sm text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap leading-relaxed">
                  {viewing?.content}
                </p>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

