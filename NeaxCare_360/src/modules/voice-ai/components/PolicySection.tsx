import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, ChevronDown, MoreHorizontal, Plus, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { VoicePolicy } from '../types';
import { POLICY_CATEGORIES, VOICE_LANGUAGES } from '../data';
import { PolicyDialog } from './PolicyDialog';
import { PolicySkeleton } from './VoiceAISkeletons';
import { lightInputClassName, lightSelectClassName } from './lightFormStyles';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface PolicySectionProps {
  policies: VoicePolicy[];
  loading?: boolean;
  saving?: boolean;
  error?: string | null;
  languageFilter?: string | null;
  onCreate: (policy: Omit<VoicePolicy, 'id' | 'updatedAt'>) => Promise<boolean | void>;
  onUpdate: (id: string, policy: Omit<VoicePolicy, 'id' | 'updatedAt'>) => Promise<boolean | void>;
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

export function PolicySection({
  policies,
  loading,
  saving,
  error,
  languageFilter,
  onCreate,
  onUpdate,
  onToggle,
  onLanguageChange,
  onRetry,
}: PolicySectionProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<VoicePolicy | null>(null);

  const selectedLanguage = languageFilter ?? 'All';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return policies.filter((policy) => {
      const matchesCategory = category === 'All' || policy.category === category;
      const matchesLanguage = selectedLanguage === 'All' || policy.language === selectedLanguage;
      const matchesSearch =
        !q ||
        policy.title.toLowerCase().includes(q) ||
        policy.body.toLowerCase().includes(q) ||
        policy.category.toLowerCase().includes(q);
      return matchesCategory && matchesLanguage && matchesSearch;
    });
  }, [policies, search, category, selectedLanguage]);

  if (loading) return <PolicySkeleton />;

  return (
    <section className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">Policies</h3>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Manage voice AI policies for your hospital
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
          Add Policy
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
            placeholder="Search policies..."
            className={`pl-9 pr-9 bg-neutral-50 dark:bg-neutral-800 ${lightInputClassName}`}
            aria-label="Search policies"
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
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 p-10 text-center space-y-2">
          <h4 className="font-semibold text-neutral-900 dark:text-neutral-100">No policies found</h4>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-md mx-auto">
            Create your first voice AI policy to get started.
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
                className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-bold text-neutral-900 dark:text-neutral-100 text-base">{policy.title}</h4>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Badge variant="secondary" className="bg-neutral-200/70 text-neutral-700 dark:text-neutral-300 font-medium">
                        {policy.category}
                      </Badge>
                      <Badge variant="secondary" className="bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 font-medium border border-indigo-100 dark:border-indigo-800/60">
                        {policy.language}
                      </Badge>
                      <Badge
                        className={
                          policy.active
                            ? 'bg-emerald-100 text-emerald-800 font-semibold'
                            : 'bg-neutral-200 text-neutral-600 dark:text-neutral-400 font-semibold'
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
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <p className="text-sm text-neutral-600 dark:text-neutral-400 line-clamp-2 leading-relaxed">{policy.body}</p>
                <p className="text-xs text-neutral-400 dark:text-neutral-500">Created: {formatDate(policy.updatedAt)}</p>

                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-400 pt-1"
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
                      <p className="mt-2 text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed border-t border-neutral-200 dark:border-neutral-800 pt-3">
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
    </section>
  );
}

