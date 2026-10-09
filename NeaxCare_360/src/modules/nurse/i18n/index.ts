import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import i18n, { normalizeAppLanguage, type AppLanguage } from '@/i18n';
import {
  type NurseTranslations,
  englishTranslations,
  hindiTranslations,
  marathiTranslations,
} from './translations';

// Register resource bundles with i18n
if (!i18n.hasResourceBundle('en', 'nurse')) {
  i18n.addResourceBundle('en', 'nurse', englishTranslations, true, true);
}
if (!i18n.hasResourceBundle('hi', 'nurse')) {
  i18n.addResourceBundle('hi', 'nurse', hindiTranslations, true, true);
}
if (!i18n.hasResourceBundle('mr', 'nurse')) {
  i18n.addResourceBundle('mr', 'nurse', marathiTranslations, true, true);
}

const translationMap: Record<AppLanguage, NurseTranslations> = {
  en: englishTranslations,
  hi: hindiTranslations,
  mr: marathiTranslations,
};

export function useNurseTranslation() {
  const { t: baseT, i18n: i18nInstance } = useTranslation();
  
  const currentLang = normalizeAppLanguage(i18nInstance.resolvedLanguage || i18nInstance.language);
  
  const nt: NurseTranslations = useMemo(() => {
    return translationMap[currentLang] || englishTranslations;
  }, [currentLang]);

  // Safe nested resolver
  const t = (path: string, fallback?: string): string => {
    try {
      const parts = path.replace(/^nurse\./, '').split('.');
      let cur: any = nt;
      for (const p of parts) {
        if (cur && typeof cur === 'object' && p in cur) {
          cur = cur[p];
        } else {
          cur = undefined;
          break;
        }
      }
      if (typeof cur === 'string') return cur;
      
      const i18nVal = baseT(path);
      if (i18nVal && i18nVal !== path) return i18nVal;
    } catch {
      // fallback
    }
    return fallback || path;
  };

  return {
    t,
    nt,
    lang: currentLang,
    isHindi: currentLang === 'hi',
    isMarathi: currentLang === 'mr',
    isEnglish: currentLang === 'en',
    i18n: i18nInstance,
  };
}

export * from './translations';
