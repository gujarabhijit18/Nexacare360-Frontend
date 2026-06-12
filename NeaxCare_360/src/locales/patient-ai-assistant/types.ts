export type PortalLang = 'en' | 'hi' | 'mr';

export type UrgencyLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export interface BotResponseSet {
  reply: string;
  suggestions: string[];
}

export interface PatientAIAssistantTranslations {
  header: {
    badge: string;
    subtitle: string;
    dispatch: string;
    langEn: string;
    langHi: string;
    langMr: string;
  };
  hero: {
    tag: string;
    title: string;
    description: string;
    clinicalAgentTitle: string;
    clinicalAgentDesc: string;
    chatWithBot: string;
  };
  simpleBooking: {
    sectionTitle: string;
    sectionSubtitle: string;
    quickBadge: string;
    steps: {
      details: string;
      symptom: string;
      doctor: string;
      schedule: string;
      confirm: string;
    };
    symptomTypeLabel: string;
    symptomTypeHint: string;
    manualSymptomLabel: string;
    manualSymptomPlaceholder: string;
    orSelectType: string;
    symptomTypes: Array<{ key: string; label: string }>;
    selectDoctor: string;
    selectDoctorHint: string;
    selectDate: string;
    selectTime: string;
    noSlots: string;
    summaryTitle: string;
    summaryPatient: string;
    summarySymptom: string;
    summaryDoctor: string;
    summaryDateTime: string;
    bookButton: string;
    back: string;
    next: string;
  };
  advancedBooking: {
    sectionTitle: string;
    sectionSubtitle: string;
  };
  bookingToggle: {
    selectPrompt: string;
    quickButton: string;
    advancedButton: string;
  };
  appointments: {
    sectionTitle: string;
    sectionSubtitle: string;
    upcoming: string;
    completed: string;
    cancelled: string;
    reschedule: string;
    cancel: string;
    noAppointments: string;
    withDoctor: string;
  };
  booking: {
    sectionTitle: string;
    nlpBadge: string;
    patientName: string;
    patientNamePlaceholder: string;
    mobile: string;
    mobilePlaceholder: string;
    mobileError10: string;
    mobileErrorStart: string;
    complaint: string;
    complaintPlaceholder: string;
    sampleHint: string;
    voiceSimTitle: string;
    alertChannel: string;
    alertSchedule: string;
    channelWhatsApp: string;
    channelSms: string;
    channelVoice: string;
    analyzeLoading: string;
    analyzeButton: string;
    consoleIdleTitle: string;
    consoleIdleDesc: string;
    assessmentTitle: string;
    assessmentSubtitle: string;
    triageLevel: string;
    aiMatchScore: string;
    confidenceSuffix: string;
    targetSpecialty: string;
    recommendedSpecialist: string;
    selectDate: string;
    selectSlot: string;
    uploadLabel: string;
    insightsTitle: string;
    lockAppointment: string;
    reset: string;
  };
  samples: Array<{ label: string; text: string }>;
  dictatedSymptomText: string;
  reminders: {
    sectionTitle: string;
    dispatcherBadge: string;
    tabWhatsapp: string;
    tabSms: string;
    tabVoice: string;
    whatsappSessionsTitle: string;
    sandboxReady: string;
    logToPrefix: string;
    logAlertSuffix: string;
    smsLogsTitle: string;
    nexacareOutboundSms: string;
    smsStatusDelivered: string;
    smsSentGateway: string;
    voiceQueueTitle: string;
    outboundVoiceTo: string;
    doctorPrefix: string;
    callBot: string;
    verificationBot: string;
    businessAssistant: string;
    sandboxLabel: string;
    confirmSlot: string;
    reschedule: string;
    cancel: string;
    selectSessionHint: string;
    smsGatewayDialer: string;
    smsGatewayPrefix: string;
    smsDemo1: string;
    smsDemo2: string;
    smsStatusDeliveredAt: string;
    smsStatusDeliveredDate: string;
  };
  voice: {
    dialerReadyTitle: string;
    dialerReadyDesc: string;
    patientLine: string;
    simulatedOutbound: string;
    statusPrefix: string;
    duration: string;
    voiceInputPlaceholder: string;
    speak: string;
    dtmfTitle: string;
    press1Confirm: string;
    press2Reschedule: string;
    press3Cancel: string;
    hangUp: string;
    statusIdle: string;
    statusDialing: string;
    statusConnected: string;
    statusCompleted: string;
    connecting: string;
    dialingTerminal: string;
    greeting: (doctorName: string) => string;
    dtmfConfirm: string;
    dtmfReschedule: string;
    dtmfCancel: string;
    dtmfUnrecognized: string;
    keypadPressed: (digit: string) => string;
    speechFallback: string;
    speechConfirm: string;
    speechCancel: string;
  };
  healthDashboard: {
    title: string;
    subtitle: string;
    remindersActive: string;
    remindersBody: string;
    recommendedActions: string;
    actionBp: string;
    actionRecords: string;
    actionFluids: string;
    followUpTitle: string;
    followUpBody: string;
  };
  emergency: {
    title: string;
    sosBadge: string;
    roleEmergency: string;
    roleCardiologist: string;
    roleGuardian: string;
    call: string;
    sosHint: string;
  };
  healthTips: {
    title: string;
    subtitle: string;
    nlpBadge: string;
    disclaimer: string;
    items: Array<{ tip: string; label: string; icon: string; color: string }>;
  };
  rescheduleModal: {
    title: string;
    newDate: string;
    selectSlot: string;
    save: string;
    cancel: string;
  };
  chat: {
    botTitle: string;
    botSubtitle: string;
    inputPlaceholder: string;
    welcome: string;
    justNow: string;
    suggestions: string[];
    botResponses: {
      symptoms: BotResponseSet;
      doctors: BotResponseSet;
      cancelAppt: BotResponseSet;
      reminders: BotResponseSet;
      hours: BotResponseSet;
      default: BotResponseSet;
    };
  };
  toasts: {
    symptomDone: string;
    nameRequired: string;
    mobileInvalid: string;
    booked: (doctor: string) => string;
    cancelled: string;
    rescheduled: string;
    whatsappConfirmed: string;
    whatsappCancelled: string;
    dictatedAdded: string;
    sampleLoaded: (label: string) => string;
    fileUploaded: (name: string) => string;
  };
  whatsappReplies: {
    confirmed: string;
    cancelled: string;
    rescheduling: string;
  };
  status: {
    urgency: Record<UrgencyLevel, string>;
    reminder: Record<string, string>;
  };
  schedules: Array<{ value: string; label: string }>;
  generated: {
    reminderWhatsapp: (doctor: string, date: string, slot: string) => string;
    reminderSms: (doctor: string, date: string, slot: string) => string;
    cancelConfirmation: (doctor: string, date: string) => string;
    rescheduleUpdate: (doctor: string, date: string, slot: string) => string;
    defaultSymptoms: string;
    patientPortalYou: string;
  };
  common: {
    percent: string;
  };
}
