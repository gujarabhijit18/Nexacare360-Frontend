import type { PatientAIAssistantTranslations } from '../types';

const englishTranslation = {
  header: {
    badge: '360 AI',
    subtitle: 'Standalone Patient AI Assistant Portal',
    dispatch: 'AI HEALTH DISPATCH ACTIVE',
    langEn: 'English',
    langHi: 'हिंदी',
    langMr: 'मराठी',
  },
  hero: {
    tag: 'Futuristic Outpatient Assistant',
    title: 'AI Healthcare Assistant',
    description:
      'Book smarter appointments with AI-powered healthcare support. Map your symptoms, get clinical specialist suggestions, and configure live WhatsApp/SMS alerts.',
    clinicalAgentTitle: 'NexaCare Clinical Agent',
    clinicalAgentDesc:
      'My neural diagnostic system processes natural complaints and maps slots in milliseconds.',
    chatWithBot: 'Chat with Agent Bot',
  },
  simpleBooking: {
    sectionTitle: 'Quick Appointment Booking',
    sectionSubtitle: 'Book in 5 simple steps — no AI analysis required',
    quickBadge: 'Quick Booking',
    steps: {
      details: 'Your Details',
      symptom: 'Symptom',
      doctor: 'Doctor',
      schedule: 'Schedule',
      confirm: 'Confirm',
    },
    symptomTypeLabel: 'What symptom are you experiencing?',
    symptomTypeHint: 'Select a category below or type your symptoms manually',
    manualSymptomLabel: 'Type your symptoms',
    manualSymptomPlaceholder: 'e.g. fever and cough for 3 days, knee pain when walking...',
    orSelectType: 'Or select a symptom category',
    symptomTypes: [
      { key: 'cardiology', label: 'Chest pain / Heart issues' },
      { key: 'general', label: 'Fever / Cough / Flu' },
      { key: 'neurology', label: 'Headache / Migraine' },
      { key: 'orthopedics', label: 'Joint / Back pain' },
      { key: 'dermatology', label: 'Skin rash / Itching' },
      { key: 'pediatrics', label: 'Child illness' },
      { key: 'other', label: 'Other / General checkup' },
    ],
    selectDoctor: 'Choose a specialist',
    selectDoctorHint: 'Doctors matched to your symptom type',
    selectDate: 'Select a date',
    selectTime: 'Select a time slot',
    noSlots: 'No slots available for this date. Please pick another date.',
    summaryTitle: 'Review your appointment',
    summaryPatient: 'Patient',
    summarySymptom: 'Symptom',
    summaryDoctor: 'Doctor',
    summaryDateTime: 'Date & Time',
    bookButton: 'Book Appointment',
    back: 'Back',
    next: 'Next',
  },
  advancedBooking: {
    sectionTitle: 'Advanced AI Booking',
    sectionSubtitle: 'AI-powered symptom analysis, triage scoring, and specialist recommendations',
  },
  bookingToggle: {
    selectPrompt: 'Choose how you would like to book your appointment',
    quickButton: 'Quick Booking',
    advancedButton: 'Advanced Booking',
  },
  appointments: {
    sectionTitle: 'Your Appointments',
    sectionSubtitle: 'Manage upcoming and past bookings',
    upcoming: 'Upcoming',
    completed: 'Completed',
    cancelled: 'Cancelled',
    reschedule: 'Reschedule',
    cancel: 'Cancel',
    noAppointments: 'No appointments yet. Book using Quick or Advanced booking above.',
    withDoctor: 'with',
  },
  booking: {
    sectionTitle: 'AI Health Assistant & Appointment Booking',
    nlpBadge: 'NLP Engine V4',
    patientName: 'Patient Full Name',
    patientNamePlaceholder: 'e.g. Your Name',
    mobile: 'Patient Mobile Number',
    mobilePlaceholder: 'e.g. 9876543210',
    mobileError10: 'Mobile number must be exactly 10 digits.',
    mobileErrorStart: 'Mobile number must start with 6-9 and be exactly 10 digits.',
    complaint: 'Describe how you feel (Clinical Complaint)',
    complaintPlaceholder:
      'e.g. Fever, coughing for 3 days and minor chest tightness when breathing deeply...',
    sampleHint: '💡 Click a sample symptom to auto-fill for demo:',
    voiceSimTitle: 'Simulate Voice Symptom Input',
    alertChannel: 'Alert Notification Channel',
    alertSchedule: 'Alert Schedule Timing',
    channelWhatsApp: 'WhatsApp Business',
    channelSms: 'SMS Gateway',
    channelVoice: 'AI Voice Outbound Call',
    analyzeLoading: 'AI Mapping Symptoms to Clinical Grid...',
    analyzeButton: 'Analyze Symptoms & Suggest Specialists',
    consoleIdleTitle: 'Diagnostic Console Idle',
    consoleIdleDesc:
      'Enter your health indicators on the left and run analysis to unlock mapped triage levels and specialized recommendations.',
    assessmentTitle: 'AI Diagnostic Assessment',
    assessmentSubtitle: 'Neural triage recommendations',
    triageLevel: 'Triage Level',
    aiMatchScore: 'AI Match Score',
    confidenceSuffix: 'Confidence',
    targetSpecialty: 'Target Clinical Specialty',
    recommendedSpecialist: 'Recommended Specialist',
    selectDate: 'Select Date',
    selectSlot: 'Select Slot',
    uploadLabel: 'Upload Medical PDFs, Labs, or Images',
    insightsTitle: 'AI Diagnostic Insights & Prep:',
    lockAppointment: 'Lock Appointment & Alerts',
    reset: 'Reset',
  },
  samples: [
    {
      label: '🫀 Chest Pain (Cardiologist)',
      text: 'Severe chest discomfort with radiating left arm pain and shortness of breath',
    },
    {
      label: '👁️ Blurry Vision (Ophthalmologist)',
      text: 'Sudden blurry vision, dry eyes, and mild headaches after screen usage',
    },
    {
      label: '🦵 Knee Stiffness (Orthopedic)',
      text: 'Persistent dull knee pain with stiffness and swelling when walking',
    },
    {
      label: '🤒 High Fever (Internal Med)',
      text: 'High fever, severe dry cough, and intense throat irritation for 3 days',
    },
    {
      label: '🩹 Skin Rash (Dermatologist)',
      text: 'Red itchy skin rashes and dry patches spreading across my forearm',
    },
    {
      label: '🧠 Migraine (Neurologist)',
      text: 'Pulsating severe one-sided headache with extreme sensitivity to light',
    },
  ],
  dictatedSymptomText:
    'I have sudden acute chest pain radiating down my left arm with cold sweats and shortness of breath.',
  reminders: {
    sectionTitle: 'AI Automated Reminders Console',
    dispatcherBadge: 'Dispatcher v2',
    tabWhatsapp: 'WhatsApp',
    tabSms: 'SMS Gateway',
    tabVoice: 'Outbound Call',
    whatsappSessionsTitle: 'Interactive Sandbox Sessions',
    sandboxReady: '● sandbox ready',
    logToPrefix: 'To:',
    logAlertSuffix: 'Alert',
    smsLogsTitle: 'Outbound SMS Gateway Logs',
    nexacareOutboundSms: 'NEXACARE OUTBOUND SMS',
    smsStatusDelivered: 'Status: DELIVERED SUCCESS',
    smsSentGateway: '✔ SENT GATEWAY',
    voiceQueueTitle: 'Voice reminders trigger queue',
    outboundVoiceTo: 'Outbound Voice Agent to:',
    doctorPrefix: 'Doctor:',
    callBot: 'Call bot',
    verificationBot: 'NexaCare Verification Bot',
    businessAssistant: '● Business Assistant',
    sandboxLabel: 'Sandbox Sandbox',
    confirmSlot: '✓ Confirm Outpatient Slot',
    reschedule: '↺ Reschedule',
    cancel: '✗ Cancel',
    selectSessionHint: 'Select a WhatsApp alert session on the left to activate preview.',
    smsGatewayDialer: 'SMS GATEWAY DIALER',
    smsGatewayPrefix: 'NEXACARE-ALERT Gateway:',
    smsDemo1:
      '"Hello Rahul, Reminder: Your appointment with Dr. Alexander Ross is tomorrow at 11:00 AM. Please arrive 15 minutes before for vitals profiling."',
    smsDemo2:
      '"Hello Rahul, Follow-up: Dr. Sarah Taylor has loaded your clinical vitals logs. Check prescription space."',
    smsStatusDeliveredAt: 'Status: Delivered (10:30 AM)',
    smsStatusDeliveredDate: 'Status: Delivered (May 18)',
  },
  voice: {
    dialerReadyTitle: 'AI Outbound Dialer Ready',
    dialerReadyDesc:
      'Click "Call bot" on any queue item to trigger an interactive AI outbound call simulation.',
    patientLine: 'Patient Line',
    simulatedOutbound: 'You (Simulated Outbound)',
    statusPrefix: 'Status:',
    duration: 'Duration',
    voiceInputPlaceholder: 'Simulate patient voice input...',
    speak: 'Speak',
    dtmfTitle: 'DTMF Keypad triggers',
    press1Confirm: 'Press 1 - Confirm',
    press2Reschedule: 'Press 2 - Reschedule',
    press3Cancel: 'Press 3 - Cancel',
    hangUp: 'Hang Up Simulation',
    statusIdle: 'Idle',
    statusDialing: 'Dialing',
    statusConnected: 'Connected',
    statusCompleted: 'Completed',
    connecting: 'Connecting',
    dialingTerminal: '... Dialing patient terminal ...',
    greeting: (doctorName: string) =>
      `Hello! This is the NexaCare AI automated agent. I am calling to verify your upcoming outpatient appointment with ${doctorName}. We have this scheduled for you. Would you like to: Press 1 to Confirm, Press 2 to Reschedule, or Press 3 to Cancel?`,
    dtmfConfirm:
      'Thank you! I have confirmed your appointment in the NexaCare system. A confirmation card has been pushed to your WhatsApp. Have a healthy day! Goodbye.',
    dtmfReschedule:
      'Understood. Initiating reschedule dashboard. Let us route you to our patient portal to select a new slot. Hang up to complete.',
    dtmfCancel:
      'We have cancelled this appointment at your request. No further alerts will be sent. Goodbye.',
    dtmfUnrecognized:
      'I did not recognize that input. Please press 1 to Confirm, 2 to Reschedule, or 3 to Cancel.',
    keypadPressed: (digit: string) => `[Pressed Keypad: ${digit}]`,
    speechFallback:
      'My clinical speech engine detected your request. Please press 1 to confirm, 2 to reschedule, or 3 to cancel so I can process your response securely.',
    speechConfirm:
      'Perfect! I will confirm this appointment. Your slot is locked. Have a great day!',
    speechCancel:
      'Understood. I have recorded a cancellation request. Your slot will be freed. Goodbye!',
  },
  healthDashboard: {
    title: 'AI Outpatient Health Insights',
    subtitle: 'Personalized pre-consult parameters',
    remindersActive: '✔ Clinical Reminders Active',
    remindersBody:
      'Based on your upcoming cardiology consultation, the verification bot has scheduled WhatsApp dispatch for 24 hours prior. Outbound AI retry dialing is active.',
    recommendedActions: 'Recommended Outpatient Actions:',
    actionBp: 'Measure blood pressure logs twice daily.',
    actionRecords: 'Bring active medications, diagnostic slips, and previous cardiograms.',
    actionFluids:
      'AI diagnostic suggests drinking at least 3L of fluids to baseline hematology parameters.',
    followUpTitle: 'Follow-up Alerts (AI Auto-trigger):',
    followUpBody: 'General checkup follow-up alert scheduled for June 10.',
  },
  emergency: {
    title: 'Emergency Contacts',
    sosBadge: 'SOS Ready',
    roleEmergency: '24/7 Hospital Helpline',
    roleCardiologist: 'Primary Cardiologist',
    roleGuardian: 'Emergency Guardian',
    call: 'Call',
    sosHint:
      'AI SOS: In emergency, press the chatbot and type "EMERGENCY" for instant triage.',
  },
  healthTips: {
    title: 'AI Patient Health Tips',
    subtitle: 'Symptom-aware daily recommendations',
    nlpBadge: 'NLP-Powered',
    disclaimer:
      '⚠ These tips are AI-generated guidance only. Always consult your assigned NexaCare specialist before making health decisions.',
    items: [
      {
        tip: 'Drink 8–10 glasses of water daily to support kidney function and maintain healthy blood pressure.',
        icon: '💧',
        label: 'Hydration',
        color: 'cyan',
      },
      {
        tip: 'Walk 30 min every morning to improve cardiovascular health and reduce systemic inflammation.',
        icon: '🚶',
        label: 'Activity',
        color: 'emerald',
      },
      {
        tip: 'Sleep 7–8 hours nightly. Poor sleep elevates cortisol, disrupts insulin and weakens immunity.',
        icon: '😴',
        label: 'Sleep',
        color: 'indigo',
      },
      {
        tip: 'Track chest pain, shortness of breath, or arm tingling — report immediately to your cardiologist.',
        icon: '🫀',
        label: 'Cardiac Alert',
        color: 'rose',
      },
      {
        tip: 'Avoid self-medicating. Always verify prescriptions through your NexaCare verified specialist.',
        icon: '💊',
        label: 'Medication Safety',
        color: 'amber',
      },
      {
        tip: 'Persistent fever above 101°F for 3+ days warrants immediate outpatient consultation and labs.',
        icon: '🤒',
        label: 'Fever Watch',
        color: 'orange',
      },
      {
        tip: 'Monitor blood pressure twice daily if you are on cardiac or hypertension medication.',
        icon: '🩺',
        label: 'BP Monitoring',
        color: 'blue',
      },
      {
        tip: 'Blurry vision or sudden eye pain can indicate systemic conditions — consult ophthalmology early.',
        icon: '👁️',
        label: 'Vision Health',
        color: 'violet',
      },
      {
        tip: 'Skin rashes that spread or itch intensely may signal allergic reactions — avoid scratching and consult dermatology.',
        icon: '🩹',
        label: 'Skin Alert',
        color: 'pink',
      },
    ],
  },
  rescheduleModal: {
    title: 'Reschedule Doctor Slot',
    newDate: 'New Consultation Date',
    selectSlot: 'Select Alternative Slot',
    save: 'Save Reschedule',
    cancel: 'Cancel',
  },
  chat: {
    botTitle: 'NexaCare AI bot',
    botSubtitle: 'Active medical concierge',
    inputPlaceholder: 'Ask a medical query or slot timings...',
    welcome:
      "Hello! I am NexaCare's AI Medical Concierge. I can help you analyze symptoms, map you to the best-suited clinical specialist, schedule appointments, and coordinate your SMS/WhatsApp reminder channels. How can I support your health journey today?",
    justNow: 'Just now',
    suggestions: [
      'I have fever and body pain',
      'Who is your top cardiologist?',
      'How do I cancel my appointment?',
      'Simulate a WhatsApp reminder',
      'What are your opening hours?',
    ],
    botResponses: {
      symptoms: {
        reply:
          'I can see you might be dealing with some discomfort. Please use our AI Symptom Checker widget at the top of the portal. Just type your symptoms there, and our clinical engine will map you to the correct department and recommend the best doctor immediately.',
        suggestions: [
          'Check symptoms for chest pain',
          'Check symptoms for seasonal flu',
          'See all doctors',
        ],
      },
      doctors: {
        reply:
          'NexaCare features highly-rated clinical specialists, including Dr. Alexander Ross (Cardiology), Dr. Sarah Taylor (General Medicine), Dr. Lisa Park (Neurology), and Dr. Emily Chen (Pediatrics). You can view their profiles and book directly under the Search Doctors section below.',
        suggestions: [
          'Book Dr. Alexander Ross',
          'Book Dr. Sarah Taylor',
          'See all doctors',
        ],
      },
      cancelAppt: {
        reply:
          'You can easily manage your scheduled appointments under the Your Appointment History timeline below. Each upcoming appointment card features interactive Reschedule and Cancel buttons. The AI will immediately sync your adjustments and update your WhatsApp and SMS alerts.',
        suggestions: ['View appointment history', 'Book new appointment'],
      },
      reminders: {
        reply:
          'NexaCare features three advanced reminder channels: SMS Gateway, WhatsApp Interactive, and AI Outbound Voice Call. When booking, you can choose your preferred channel. You can also test simulations for all three channels in the interactive widgets below!',
        suggestions: [
          'Simulate Voice Call',
          'Check WhatsApp sandbox',
          'Check SMS gateway',
        ],
      },
      hours: {
        reply:
          'NexaCare Hospital is open 24/7 for Emergency and ICU support. Outpatient clinics operate Monday to Saturday from 08:00 AM to 08:00 PM. Our AI Patient Assistant is available 24/7 to manage your bookings.',
        suggestions: ['Book appointment', 'See available doctors'],
      },
      default: {
        reply:
          'I understand. I can assist you with booking smarter appointments, tracking clinical symptoms, rescheduling, or simulating SMS/WhatsApp/Voice Call automation. What would you like to do next?',
        suggestions: ['Symptom Checker', 'Browse Doctors', 'Simulate Outbound Call'],
      },
    },
  },
  toasts: {
    symptomDone: 'AI Symptom profiling completed with high confidence!',
    nameRequired: 'Error: Patient Full Name is required to book an appointment.',
    mobileInvalid:
      'Error: Patient mobile number must start with 6, 7, 8, or 9 and be exactly 10 digits.',
    booked: (doctor: string) =>
      `AI scheduled your appointment with ${doctor} successfully!`,
    cancelled: 'Appointment cancelled successfully.',
    rescheduled: 'Appointment rescheduled successfully!',
    whatsappConfirmed: 'WhatsApp status updated to CONFIRMED.',
    whatsappCancelled: 'Appointment cancelled via WhatsApp.',
    dictatedAdded: 'Dictated simulation symptoms added!',
    sampleLoaded: (label: string) => `Sample Loaded: "${label}"`,
    fileUploaded: (name: string) => `Document "${name}" uploaded successfully!`,
  },
  whatsappReplies: {
    confirmed:
      '✓ Confirmed! Your slot is locked. The AI voice assistant will not perform retry calls.',
    cancelled: '✗ Cancelled. Appointment freed in clinical slots.',
    rescheduling:
      '↺ Rescheduling initiated. Please select a new slot on the modal.',
  },
  status: {
    urgency: {
      Low: 'Low',
      Medium: 'Medium',
      High: 'High',
      Critical: 'Critical',
    },
    reminder: {
      Sent: 'Sent',
      Delivered: 'Delivered',
      Read: 'Read',
      Confirmed: 'Confirmed',
      Rescheduled: 'Rescheduled',
      Cancelled: 'Cancelled',
      Failed: 'Failed',
    },
  },
  schedules: [
    { value: '24 hours before', label: '24 hours before' },
    { value: '12 hours before', label: '12 hours before' },
    { value: '4 hours before', label: '4 hours before' },
    { value: '2 hours before', label: '2 hours before' },
    { value: '1 hour before', label: '1 hour before' },
  ],
  generated: {
    reminderWhatsapp: (doctor: string, date: string, slot: string) =>
      `Hello! Reminder: Your appointment with ${doctor} is scheduled for ${date} at ${slot}. Please reply with: ✓ Confirm, ↺ Reschedule, or ✗ Cancel.`,
    reminderSms: (doctor: string, date: string, slot: string) =>
      `NEXACARE ALERT: Reminder: Your appointment with ${doctor} is scheduled for ${date} at ${slot}.`,
    cancelConfirmation: (doctor: string, date: string) =>
      `NEXACARE CONFIRMATION: Your appointment with ${doctor} on ${date} has been cancelled successfully.`,
    rescheduleUpdate: (doctor: string, date: string, slot: string) =>
      `NEXACARE UPDATE: Your appointment with ${doctor} has been rescheduled to ${date} at ${slot}.`,
    defaultSymptoms: 'Standard medical checkup and health monitoring.',
    patientPortalYou: 'You (Patient Portal)',
  },
  common: {
    percent: '%',
  },
} satisfies PatientAIAssistantTranslations;

export default englishTranslation;
