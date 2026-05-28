import type { BotResponseSet, PatientAIAssistantTranslations, PortalLang } from './types';
import englishTranslation from './english/translation';
import hindiTranslation from './hindi/translation';
import marathiTranslation from './marathi/translation';

const translations: Record<PortalLang, PatientAIAssistantTranslations> = {
  en: englishTranslation,
  hi: hindiTranslation,
  mr: marathiTranslation,
};

export function getPatientAIAssistantTranslations(
  lang: PortalLang
): PatientAIAssistantTranslations {
  return translations[lang];
}

export function getLocalizedBotResponse(
  lang: PortalLang,
  userInput: string
): BotResponseSet {
  const copy = getPatientAIAssistantTranslations(lang);
  const query = userInput.toLowerCase().trim();
  const { botResponses } = copy.chat;

  if (
    query.includes('fever') ||
    query.includes('cough') ||
    query.includes('pain') ||
    query.includes('symptom') ||
    query.includes('sick') ||
    query.includes('बुखार') ||
    query.includes('खांसी') ||
    query.includes('दर्द') ||
    query.includes('लक्षण') ||
    query.includes('ताप') ||
    query.includes('खोकला')
  ) {
    return botResponses.symptoms;
  }

  if (
    query.includes('doctor') ||
    query.includes('specialist') ||
    query.includes('cardiologist') ||
    query.includes('neurologist') ||
    query.includes('pediatrician') ||
    query.includes('डॉक्टर') ||
    query.includes('तज्ञ') ||
    query.includes('कार्डियो')
  ) {
    return botResponses.doctors;
  }

  if (
    query.includes('cancel') ||
    query.includes('reschedule') ||
    query.includes('change appointment') ||
    query.includes('रद्द') ||
    query.includes('पुनर्निर्धार') ||
    query.includes('पुनर्नियोज')
  ) {
    return botResponses.cancelAppt;
  }

  if (
    query.includes('reminder') ||
    query.includes('whatsapp') ||
    query.includes('sms') ||
    query.includes('voice') ||
    query.includes('call') ||
    query.includes('रिमाइंडर') ||
    query.includes('व्हॉइस') ||
    query.includes('कॉल')
  ) {
    return botResponses.reminders;
  }

  if (
    query.includes('hours') ||
    query.includes('timing') ||
    query.includes('open') ||
    query.includes('समय') ||
    query.includes('वेळ') ||
    query.includes('खुल')
  ) {
    return botResponses.hours;
  }

  return botResponses.default;
}

export function getActiveLanguageLabel(lang: PortalLang): string {
  const copy = getPatientAIAssistantTranslations(lang);
  if (lang === 'hi') return copy.header.langHi;
  if (lang === 'mr') return copy.header.langMr;
  return copy.header.langEn;
}

export function getVoiceStatusLabel(
  lang: PortalLang,
  status: 'Idle' | 'Dialing' | 'Connected' | 'Completed'
): string {
  const v = getPatientAIAssistantTranslations(lang).voice;
  switch (status) {
    case 'Dialing':
      return v.statusDialing;
    case 'Connected':
      return v.statusConnected;
    case 'Completed':
      return v.statusCompleted;
    default:
      return v.statusIdle;
  }
}

export type { PortalLang, PatientAIAssistantTranslations, BotResponseSet };
