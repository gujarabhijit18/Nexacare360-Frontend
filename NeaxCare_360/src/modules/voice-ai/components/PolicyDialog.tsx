import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { VoicePolicy } from '../types';
import { POLICY_CATEGORIES, VOICE_LANGUAGES } from '../data';
import { lightInputClassName, lightSelectClassName, lightTextareaClassName } from './lightFormStyles';

interface PolicyDialogProps {
  open: boolean;
  initial?: VoicePolicy | null;
  onClose: () => void;
  onSave: (policy: Omit<VoicePolicy, 'id' | 'updatedAt'> & { id?: string }) => void;
}

const emptyForm = {
  title: '',
  category: 'Appointment',
  language: 'English',
  body: '',
  active: true,
};

export function PolicyDialog({ open, initial, onClose, onSave }: PolicyDialogProps) {
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setForm({
        title: initial.title,
        category: initial.category,
        language: initial.language,
        body: initial.body,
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
          <DialogTitle className="text-slate-900">{initial ? 'Edit Policy' : 'Add Policy'}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.title.trim() || !form.body.trim()) return;
            onSave({
              id: initial?.id,
              title: form.title.trim(),
              category: form.category,
              language: form.language,
              body: form.body.trim(),
              active: form.active,
            });
          }}
        >
          <div>
            <label htmlFor="policy-title" className="text-xs font-semibold mb-1.5 block">
              Title
            </label>
            <Input
              id="policy-title"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              required
             className={lightInputClassName}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="policy-category" className="text-xs font-semibold mb-1.5 block">
                Category
              </label>
              <select
                id="policy-category"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className={lightSelectClassName}
              >
                {POLICY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="policy-language" className="text-xs font-semibold mb-1.5 block">
                Language
              </label>
              <select
                id="policy-language"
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
          </div>
          <div>
            <label htmlFor="policy-body" className="text-xs font-semibold mb-1.5 block">
              Policy body
            </label>
            <textarea
              id="policy-body"
              rows={5}
              value={form.body}
              onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
              required
              className={lightTextareaClassName}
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
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} className="border-slate-300 bg-white text-slate-700 hover:bg-slate-50">
              Cancel
            </Button>
            <Button type="submit">Save Policy</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
