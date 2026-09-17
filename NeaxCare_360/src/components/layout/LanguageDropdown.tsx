import { Check, Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { APP_LANGUAGES, normalizeAppLanguage, type AppLanguage } from '@/i18n';

interface LanguageDropdownProps {
  isDark: boolean;
}

export function LanguageDropdown({ isDark }: LanguageDropdownProps) {
  const { i18n, t } = useTranslation();
  const current = normalizeAppLanguage(i18n.resolvedLanguage || i18n.language);

  const setLanguage = (code: AppLanguage) => {
    void i18n.changeLanguage(code);
  };

  const currentLabel = t(`languages.${current}.label`);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          aria-label={t('languages.selectLabel')}
          className={`h-9 gap-1.5 rounded-xl border px-2.5 sm:px-3 transition-all cursor-pointer ${
            isDark
              ? 'border-white/10 bg-white/5 text-neutral-200 hover:bg-white/10'
              : 'border-neutral-200/80 bg-neutral-50 text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900'
          }`}
        >
          <Languages size={16} className="shrink-0 text-indigo-600 dark:text-indigo-400" />
          <span className="hidden sm:inline text-xs font-bold max-w-[5.5rem] truncate">{currentLabel}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52 rounded-xl p-1.5 shadow-xl">
        <DropdownMenuLabel className="font-bold text-xs text-neutral-500 dark:text-neutral-400">
          {t('languages.selectLabel')}
        </DropdownMenuLabel>
        {APP_LANGUAGES.map((code) => {
          const active = code === current;
          return (
            <DropdownMenuItem
              key={code}
              onClick={() => setLanguage(code)}
              className="cursor-pointer rounded-lg text-xs font-semibold flex items-center justify-between gap-2"
            >
              <span className="truncate">{t(`languages.${code}.label`)}</span>
              {active && <Check size={14} className="shrink-0 text-indigo-600" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
