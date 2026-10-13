import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { VoiceFaq } from '../types';
import { LANGUAGE_CODE_OPTIONS } from '../types';
import { lightInputClassName, lightSelectClassName, lightTextareaClassName } from './lightFormStyles';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface FAQDialogProps {
  open: boolean;
  initial?: VoiceFaq | null;
  saving?: boolean;
  onClose: () => void;
  onSave: (faq: Omit<VoiceFaq, 'id' | 'updatedAt'> & { id?: string }) => void;
}

const emptyForm = {
  question: '',
  answer: '',
  language: 'en',
  category: 'General',
  tags: '',
  active: true,
};

export function FAQDialog({ open, initial, saving, onClose, onSave }: FAQDialogProps) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};
    if (!form.question.trim()) newErrors.question = 'Question is required';
    if (!form.answer.trim()) newErrors.answer = 'Answer is required';
    if (!form.language) newErrors.language = 'Language is required';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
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
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="max-w-[min(36rem,calc(100vw-1.5rem))] max-h-[85vh] overflow-y-auto bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 border-neutral-200 dark:border-neutral-800">
        <DialogHeader>
          <DialogTitle className="text-neutral-900 dark:text-neutral-100">
            {initial ? 'Edit FAQ' : 'Add FAQ'}
          </DialogTitle>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="faq-question" className="text-xs font-semibold mb-1.5 block">
              Question <span className="text-red-500">*</span>
            </label>
            <Input
              id="faq-question"
              value={form.question}
              onChange={(e) => {
                setForm((f) => ({ ...f, question: e.target.value }));
                if (errors.question) setErrors((prev) => ({ ...prev, question: '' }));
              }}
              placeholder="e.g. What are the hospital visiting hours?"
              className={lightInputClassName}
            />
            {errors.question && (
              <p className="text-xs text-red-500 mt-1">{errors.question}</p>
            )}
          </div>
          <div>
            <label htmlFor="faq-answer" className="text-xs font-semibold mb-1.5 block">
              Answer <span className="text-red-500">*</span>
            </label>
            <textarea
              id="faq-answer"
              value={form.answer}
              onChange={(e) => {
                setForm((f) => ({ ...f, answer: e.target.value }));
                if (errors.answer) setErrors((prev) => ({ ...prev, answer: '' }));
              }}
              rows={4}
              placeholder="Provide a clear and helpful answer..."
              className={lightTextareaClassName}
            />
            {errors.answer && (
              <p className="text-xs text-red-500 mt-1">{errors.answer}</p>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="faq-language" className="text-xs font-semibold mb-1.5 block">
                Language <span className="text-red-500">*</span>
              </label>
              <select
                id="faq-language"
                value={form.language}
                onChange={(e) => {
                  setForm((f) => ({ ...f, language: e.target.value }));
                  if (errors.language) setErrors((prev) => ({ ...prev, language: '' }));
                }}
                className={lightSelectClassName}
              >
                {LANGUAGE_CODE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {errors.language && (
                <p className="text-xs text-red-500 mt-1">{errors.language}</p>
              )}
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
                <option value="General">General</option>
                <option value="Visiting Hours">Visiting Hours</option>
                <option value="Appointments">Appointments</option>
                <option value="Emergency">Emergency</option>
                <option value="Pharmacy">Pharmacy</option>
                <option value="Insurance">Insurance</option>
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
              placeholder="Comma-separated, e.g. appointment, pharmacy"
              className={lightInputClassName}
            />
          </div>
          <div className="flex items-center justify-between rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 py-2">
            <span className="text-sm font-medium">Active</span>
            <button
              type="button"
              role="switch"
              aria-checked={form.active}
              onClick={() => setForm((f) => ({ ...f, active: !f.active }))}
              className={`relative h-7 w-12 rounded-full ${form.active ? 'bg-emerald-500' : 'bg-neutral-300'}`}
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
              onClick={onClose}
              disabled={saving}
              className="border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <span className="flex items-center gap-2">
                  <Loader2 size={14} className="animate-spin" />
                  {initial ? 'Updating...' : 'Creating...'}
                </span>
              ) : initial ? (
                'Update FAQ'
              ) : (
                'Save FAQ'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
