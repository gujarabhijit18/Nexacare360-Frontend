import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { VoiceDocument } from '../types';
import { DOCUMENT_SOURCES, VOICE_LANGUAGES } from '../data';
import { lightInputClassName, lightSelectClassName, lightTextareaClassName } from './lightFormStyles';

const MAX_CHARS = 5000;

interface DocumentDialogProps {
  open: boolean;
  initial?: VoiceDocument | null;
  onClose: () => void;
  onSave: (doc: Omit<VoiceDocument, 'id' | 'updatedAt'> & { id?: string }) => void;
}

const emptyForm = {
  title: '',
  description: '',
  content: '',
  source: 'Hospital Admin',
  language: 'English',
  category: 'General',
  active: true,
};

export function DocumentDialog({ open, initial, onClose, onSave }: DocumentDialogProps) {
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setForm({
        title: initial.title,
        description: initial.description,
        content: initial.content,
        source: initial.source,
        language: initial.language,
        category: initial.category,
        active: initial.active,
      });
    } else {
      setForm(emptyForm);
    }
  }, [open, initial]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="max-w-2xl bg-white text-slate-900 border-slate-200">
        <DialogHeader>
          <DialogTitle className="text-slate-900">{initial ? 'Edit Document' : 'Upload / Create Document'}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.title.trim() || !form.content.trim()) return;
            onSave({
              id: initial?.id,
              title: form.title.trim(),
              description: form.description.trim() || form.content.trim().slice(0, 120),
              content: form.content.trim().slice(0, MAX_CHARS),
              source: form.source,
              language: form.language,
              category: form.category,
              active: form.active,
            });
          }}
        >
          <div>
            <label htmlFor="doc-title" className="text-xs font-semibold mb-1.5 block">
              Title
            </label>
            <Input
              id="doc-title"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              required
             className={lightInputClassName}
            />
          </div>
          <div>
            <label htmlFor="doc-content" className="text-xs font-semibold mb-1.5 block">
              Content
            </label>
            <textarea
              id="doc-content"
              rows={7}
              value={form.content}
              maxLength={MAX_CHARS}
              onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
              required
              className={lightTextareaClassName}
            />
            <p className="text-xs text-slate-500 mt-1 text-right">
              {form.content.length.toLocaleString()} / {MAX_CHARS.toLocaleString()} characters
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="doc-source" className="text-xs font-semibold mb-1.5 block">
                Source
              </label>
              <select
                id="doc-source"
                value={form.source}
                onChange={(e) => setForm((f) => ({ ...f, source: e.target.value }))}
                className={lightSelectClassName}
              >
                {DOCUMENT_SOURCES.map((source) => (
                  <option key={source} value={source}>
                    {source}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="doc-language" className="text-xs font-semibold mb-1.5 block">
                Language
              </label>
              <select
                id="doc-language"
                value={form.language}
                onChange={(e) => setForm((f) => ({ ...f, language: e.target.value }))}
                className={lightSelectClassName}
              >
                {VOICE_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="doc-category" className="text-xs font-semibold mb-1.5 block">
                Category
              </label>
              <Input
                id="doc-category"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
               className={lightInputClassName}
            />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2">
            <span className="text-sm font-medium">Active</span>
            <button
              type="button"
              role="switch"
              aria-checked={form.active}
              onClick={() => setForm((f) => ({ ...f, active: !f.active }))}
              className={`relative h-7 w-12 rounded-full ${form.active ? 'bg-emerald-500' : 'bg-slate-300'}`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                  form.active ? 'translate-x-5' : ''
                }`}
              />
            </button>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} className="border-slate-300 bg-white text-slate-700 hover:bg-slate-50">
              Cancel
            </Button>
            <Button type="submit">Save Document</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
