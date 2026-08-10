import { useMemo, useState } from 'react';
import { FileText, MoreHorizontal, Plus, Search, X } from 'lucide-react';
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

interface DocumentSectionProps {
  documents: VoiceDocument[];
  loading?: boolean;
  onCreate: (doc: Omit<VoiceDocument, 'id' | 'updatedAt'>) => void;
  onUpdate: (id: string, doc: Omit<VoiceDocument, 'id' | 'updatedAt'>) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function DocumentSection({
  documents,
  loading,
  onCreate,
  onUpdate,
  onToggle,
  onDelete,
}: DocumentSectionProps) {
  const [search, setSearch] = useState('');
  const [language, setLanguage] = useState('All');
  const [source, setSource] = useState('All');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<VoiceDocument | null>(null);
  const [viewing, setViewing] = useState<VoiceDocument | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((doc) => {
      const matchesLanguage = language === 'All' || doc.language === language;
      const matchesSource = source === 'All' || doc.source === source;
      const matchesSearch =
        !q ||
        doc.title.toLowerCase().includes(q) ||
        doc.description.toLowerCase().includes(q) ||
        doc.content.toLowerCase().includes(q);
      return matchesLanguage && matchesSource && matchesSearch;
    });
  }, [documents, search, language, source]);

  if (loading) return <DocumentSkeleton />;

  return (
    <section className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Documents</h3>
          <p className="text-sm text-slate-500">
            Source documents that ground Voice AI hospital answers.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
        >
          <Plus size={14} className="mr-1.5" />
          Upload / Create Document
        </Button>
      </div>

      <div className="flex flex-col md:flex-row gap-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search documents"
            className={`pl-9 pr-9 bg-slate-50 ${lightInputClassName}`}
            aria-label="Search documents"
          />
          {search && (
            <button
              type="button"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400"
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
        <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <h4 className="font-semibold text-slate-900">No documents found</h4>
          <p className="text-sm text-slate-500 mt-1">
            Add hospital guides so Voice AI can answer with accurate information.
          </p>
          <Button
            type="button"
            className="mt-4"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            Upload / Create Document
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((doc) => (
            <article
              key={doc.id}
              className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex gap-3"
            >
              <div className="h-11 w-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <FileText size={18} aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-semibold text-slate-900">{doc.title}</h4>
                    <p className="text-sm text-slate-500 mt-1 line-clamp-2">
                      {doc.description}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2 items-center">
                      <Badge variant="secondary">{doc.source}</Badge>
                      <Badge variant="secondary">{doc.language}</Badge>
                      <Badge
                        className={
                          doc.active
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }
                      >
                        {doc.active ? 'Active' : 'Inactive'}
                      </Badge>
                      <span className="text-xs text-slate-400">Updated {formatDate(doc.updatedAt)}</span>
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
                      <DropdownMenuItem className="text-rose-600" onClick={() => setDeleteId(doc.id)}>
                        Delete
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

      <Dialog open={Boolean(viewing)} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="max-w-2xl bg-white text-slate-900">
          <DialogHeader>
            <DialogTitle>{viewing?.title}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-600 whitespace-pre-wrap leading-relaxed">
            {viewing?.content}
          </p>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={Boolean(deleteId)}
        description="This document will be removed from the Voice AI knowledge base."
        itemLabel={documents.find((d) => d.id === deleteId)?.title}
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) onDelete(deleteId);
          setDeleteId(null);
        }}
      />
    </section>
  );
}
