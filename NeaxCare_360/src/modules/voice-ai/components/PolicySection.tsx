import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, MoreHorizontal, Plus, Search, X } from 'lucide-react';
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
import type { VoicePolicy } from '../types';
import { POLICY_CATEGORIES, VOICE_LANGUAGES } from '../data';
import { PolicyDialog } from './PolicyDialog';
import { PolicySkeleton } from './VoiceAISkeletons';
import { lightInputClassName, lightSelectClassName } from './lightFormStyles';

interface PolicySectionProps {
  policies: VoicePolicy[];
  loading?: boolean;
  onCreate: (policy: Omit<VoicePolicy, 'id' | 'updatedAt'>) => void;
  onUpdate: (id: string, policy: Omit<VoicePolicy, 'id' | 'updatedAt'>) => void;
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

export function PolicySection({
  policies,
  loading,
  onCreate,
  onUpdate,
  onToggle,
  onDelete,
}: PolicySectionProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [language, setLanguage] = useState('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<VoicePolicy | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return policies.filter((policy) => {
      const matchesCategory = category === 'All' || policy.category === category;
      const matchesLanguage = language === 'All' || policy.language === language;
      const matchesSearch =
        !q ||
        policy.title.toLowerCase().includes(q) ||
        policy.body.toLowerCase().includes(q) ||
        policy.category.toLowerCase().includes(q);
      return matchesCategory && matchesLanguage && matchesSearch;
    });
  }, [policies, search, category, language]);

  if (loading) return <PolicySkeleton />;

  return (
    <section className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Policies</h3>
          <p className="text-sm text-slate-500">
            Hospital operating policies used during Voice AI conversations.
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
          Add Policy
        </Button>
      </div>

      <div className="flex flex-col md:flex-row gap-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search policies"
            className={`pl-9 pr-9 bg-slate-50 ${lightInputClassName}`}
            aria-label="Search policies"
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
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Category filter"
          className={lightSelectClassName}
        >
          <option value="All">All categories</option>
          {POLICY_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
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
        <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <h4 className="font-semibold text-slate-900">No policies found</h4>
          <p className="text-sm text-slate-500 mt-1">
            No hospital policies match your current filters.
          </p>
          <Button
            type="button"
            className="mt-4"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            Add Policy
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((policy) => {
            const expanded = expandedId === policy.id;
            return (
              <article
                key={policy.id}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-semibold text-slate-900">{policy.title}</h4>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Badge variant="secondary">{policy.category}</Badge>
                      <Badge variant="secondary">{policy.language}</Badge>
                      <Badge
                        className={
                          policy.active
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }
                      >
                        {policy.active ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button type="button" variant="ghost" size="icon" aria-label={`Actions for ${policy.title}`}>
                        <MoreHorizontal size={16} />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() => {
                          setEditing(policy);
                          setDialogOpen(true);
                        }}
                      >
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => onToggle(policy.id)}>
                        {policy.active ? 'Deactivate' : 'Activate'}
                      </DropdownMenuItem>
                      <DropdownMenuItem className="text-rose-600" onClick={() => setDeleteId(policy.id)}>
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <p className="text-sm text-slate-500 mt-3 line-clamp-2">{policy.body}</p>
                <p className="text-xs text-slate-400 mt-2">Updated {formatDate(policy.updatedAt)}</p>

                <button
                  type="button"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600"
                  onClick={() => setExpandedId(expanded ? null : policy.id)}
                  aria-expanded={expanded}
                >
                  View Full Policy
                  <ChevronDown size={14} className={expanded ? 'rotate-180 transition-transform' : 'transition-transform'} />
                </button>

                <AnimatePresence initial={false}>
                  {expanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <p className="mt-3 text-sm text-slate-700 leading-relaxed border-t border-slate-100 pt-3">
                        {policy.body}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </article>
            );
          })}
        </div>
      )}

      <PolicyDialog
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
        description="This policy will be removed from Voice AI responses."
        itemLabel={policies.find((p) => p.id === deleteId)?.title}
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) onDelete(deleteId);
          setDeleteId(null);
        }}
      />
    </section>
  );
}
