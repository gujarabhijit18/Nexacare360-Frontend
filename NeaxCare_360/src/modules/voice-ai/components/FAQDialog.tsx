import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { VoiceFaq } from '../types';
import { FAQ_CATEGORIES, VOICE_LANGUAGES } from '../data';
import { lightInputClassName, lightSelectClassName, lightTextareaClassName } from './lightFormStyles';

interface FAQDialogProps {
  open: boolean;
  initial?: VoiceFaq | null;
  onClose: () => void;
  onSave: (faq: Omit<VoiceFaq, 'id' | 'updatedAt'> & { id?: string }) => void;
}

const emptyForm = {
  question: '',
  answer: '',
  language: 'English',
  category: 'General',
  tags: '',
  active: true,
};

export function FAQDialog({ open, initial, onClose, onSave }: FAQDialogProps) {
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setForm({
        question: initial.question,
        answer: initial.answer,
        language: initial.language,
        category: initial.category,
        tags: initial.tags.join(', '),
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
      <DialogContent className="max-w-xl bg-white text-slate-900 border-slate-200">
        <DialogHeader>
          <DialogTitle className="text-slate-900">{initial ? 'Edit FAQ' : 'Add FAQ'}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.question.trim() || !form.answer.trim()) return;
            onSave({
              id: initial?.id,
              question: form.question.trim(),
              answer: form.answer.trim(),
              language: form.language,
              category: form.category,
              tags: form.tags
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean),
              active: form.active,
            });
          }}
        >
          <div>
            <label htmlFor="faq-question" className="text-xs font-semibold mb-1.5 block">
              Question
            </label>
            <Input
              id="faq-question"
              value={form.question}
              onChange={(e) => setForm((f) => ({ ...f, question: e.target.value }))}
              required
             className={lightInputClassName}
            />
          </div>
          <div>
            <label htmlFor="faq-answer" className="text-xs font-semibold mb-1.5 block">
              Answer
            </label>
            <textarea
              id="faq-answer"
              value={form.answer}
              onChange={(e) => setForm((f) => ({ ...f, answer: e.target.value }))}
              required
              rows={4}
              className={lightTextareaClassName}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="faq-language" className="text-xs font-semibold mb-1.5 block">
                Language
              </label>
              <select
                id="faq-language"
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
              <label htmlFor="faq-category" className="text-xs font-semibold mb-1.5 block">
                Category
              </label>
              <select
                id="faq-category"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className={lightSelectClassName}
              >
                {FAQ_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="faq-tags" className="text-xs font-semibold mb-1.5 block">
              Tags
            </label>
            <Input
              id="faq-tags"
              value={form.tags}
              onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
              placeholder="appointment, pharmacy"
             className={lightInputClassName}
            />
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
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="border-slate-300 bg-white text-slate-700 hover:bg-slate-50">
              Cancel
            </Button>
            <Button type="submit">Save FAQ</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
