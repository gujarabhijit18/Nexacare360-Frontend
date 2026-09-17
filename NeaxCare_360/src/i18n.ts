import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import en from '@/locales/All Project/english/translation.json';
import hi from '@/locales/All Project/hindi/translation.json';
import mr from '@/locales/All Project/marathi/translation.json';

export const APP_LANG_STORAGE_KEY = 'nexacare_ui_lang';

export type AppLanguage = 'en' | 'hi' | 'mr';

export const APP_LANGUAGES: AppLanguage[] = ['en', 'hi', 'mr'];

export function normalizeAppLanguage(lng: string | undefined): AppLanguage {
  if (lng?.startsWith('hi')) return 'hi';
  if (lng?.startsWith('mr')) return 'mr';
  return 'en';
}

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      hi: { translation: hi },
      mr: { translation: mr },
    },
    fallbackLng: 'en',
    supportedLngs: APP_LANGUAGES,
    nonExplicitSupportedLngs: true,
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: APP_LANG_STORAGE_KEY,
      caches: ['localStorage'],
    },
  });

export default i18n;
