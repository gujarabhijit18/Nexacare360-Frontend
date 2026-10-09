import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { VoiceDocument } from '../types';
import { DOCUMENT_SOURCES, VOICE_LANGUAGES } from '../data';
import { lightInputClassName, lightSelectClassName, lightTextareaClassName } from './lightFormStyles';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface DocumentDialogProps {
  open: boolean;
  initial?: VoiceDocument | null;
  loading?: boolean;
  onClose: () => void;
  onSave: (doc: Omit<VoiceDocument, 'id' | 'updatedAt'> & { id?: string }) => void;
}

const emptyForm = {
  title: '',
  content: '',
  source: 'Hospital Admin',
  language: 'English',
  category: 'General',
  active: true,
};

export function DocumentDialog({ open, initial, loading, onClose, onSave }: DocumentDialogProps) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (initial) {
      setForm({
        title: initial.title,
        content: initial.content,
        source: initial.source || 'Hospital Admin',
        language: initial.language || 'English',
        category: initial.category || 'General',
        active: initial.active ?? true,
      });
    } else {
      setForm(emptyForm);
    }
  }, [open, initial]);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!form.title.trim()) errs.title = 'Document title is required';
    if (!form.content.trim()) errs.content = 'Document content is required';
    if (!form.source.trim()) errs.source = 'Source is required';
    if (!form.language) errs.language = 'Language is required';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    onSave({
      id: initial?.id,
      title: form.title.trim(),
      description: form.content.trim().slice(0, 120),
      content: form.content.trim(),
      source: form.source.trim(),
      language: form.language,
      category: form.category,
      active: form.active,
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !loading) onClose();
      }}
    >
      <DialogContent className="max-w-[min(42rem,calc(100vw-1.5rem))] max-h-[85vh] overflow-y-auto bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 border-neutral-200 dark:border-neutral-800">
        <DialogHeader>
          <DialogTitle className="text-neutral-900 dark:text-neutral-100">{initial ? 'Edit Document' : 'Add Document'}</DialogTitle>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="doc-title" className="text-xs font-semibold mb-1.5 block">
              Document Title <span className="text-red-500">*</span>
            </label>
            <Input
              id="doc-title"
              value={form.title}
              disabled={loading}
              onChange={(e) => {
                setForm((f) => ({ ...f, title: e.target.value }));
                if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
              }}
              placeholder="e.g. Hospital Information Guide"
              className={lightInputClassName}
            />
            {errors.title && <p className="text-xs text-red-500 mt-1">{errors.title}</p>}
          </div>
          <div>
            <label htmlFor="doc-content" className="text-xs font-semibold mb-1.5 block">
              Document Content <span className="text-red-500">*</span>
            </label>
            <textarea
              id="doc-content"
              rows={8}
              value={form.content}
              disabled={loading}
              onChange={(e) => {
                setForm((f) => ({ ...f, content: e.target.value }));
                if (errors.content) setErrors((prev) => ({ ...prev, content: '' }));
              }}
              placeholder="Enter full document text content..."
              className={lightTextareaClassName}
            />
            {errors.content && <p className="text-xs text-red-500 mt-1">{errors.content}</p>}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="doc-source" className="text-xs font-semibold mb-1.5 block">
                Source <span className="text-red-500">*</span>
              </label>
              <select
                id="doc-source"
                value={form.source}
                disabled={loading}
                onChange={(e) => {
                  setForm((f) => ({ ...f, source: e.target.value }));
                  if (errors.source) setErrors((prev) => ({ ...prev, source: '' }));
                }}
                className={lightSelectClassName}
              >
                {DOCUMENT_SOURCES.map((source) => (
                  <option key={source} value={source}>
                    {source}
                  </option>
                ))}
              </select>
              {errors.source && <p className="text-xs text-red-500 mt-1">{errors.source}</p>}
            </div>
            <div>
              <label htmlFor="doc-language" className="text-xs font-semibold mb-1.5 block">
                Language <span className="text-red-500">*</span>
              </label>
              <select
                id="doc-language"
                value={form.language}
                disabled={loading}
                onChange={(e) => {
                  setForm((f) => ({ ...f, language: e.target.value }));
                  if (errors.language) setErrors((prev) => ({ ...prev, language: '' }));
                }}
                className={lightSelectClassName}
              >
                {VOICE_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
              {errors.language && <p className="text-xs text-red-500 mt-1">{errors.language}</p>}
            </div>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 py-2 bg-neutral-50 dark:bg-neutral-800">
            <div>
              <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 block">Active Status</span>
              <span className="text-xs text-neutral-500 dark:text-neutral-400">Enable document grounding for Voice AI answers</span>
            </div>
            <button
              type="button"
              role="switch"
              disabled={loading}
              aria-checked={form.active}
              onClick={() => setForm((f) => ({ ...f, active: !f.active }))}
              className={`relative h-7 w-12 rounded-full transition-colors ${form.active ? 'bg-emerald-500' : 'bg-neutral-300'}`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white dark:bg-neutral-900 shadow transition-transform ${
                  form.active ? 'translate-x-5' : ''
                }`}
              />
            </button>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={onClose}
              className="border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="bg-indigo-600 hover:bg-indigo-700 text-white min-w-[100px]">
              {loading ? (
                <span className="flex items-center gap-1.5">
                  <Loader2 size={14} className="animate-spin" />
                  {initial ? 'Updating...' : 'Creating...'}
                </span>
              ) : initial ? (
                'Update Document'
              ) : (
                'Create Document'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

