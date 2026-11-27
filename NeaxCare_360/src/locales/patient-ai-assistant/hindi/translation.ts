import type { PatientAIAssistantTranslations } from '../types';

const hindiTranslation = {
  header: {
    badge: 'NEXA360AI',
    subtitle: 'स्वतंत्र रोगी AI सहायक पोर्टल',
    dispatch: 'AI स्वास्थ्य डिस्पैच सक्रिय',
    langEn: 'English',
    langHi: 'हिंदी',
    langMr: 'मराठी',
  },
  hero: {
    tag: 'आधुनिक बाह्य रोगी सहायक',
    title: 'AI स्वास्थ्य सहायक',
    description:
      'AI से स्मार्ट अपॉइंटमेंट बुक करें। लक्षणों का मिलान करें, विशेषज्ञ सुझाव पाएं और WhatsApp/SMS अलर्ट सेट करें।',
    clinicalAgentTitle: 'नेक्साकेयर क्लिनिकल एजेंट',
    clinicalAgentDesc:
      'मेरा न्यूरल सिस्टम शिकायतों को समझकर सेकंडों में स्लॉट मैप करता है।',
    chatWithBot: 'एजेंट बॉट से चैट करें',
  },
  simpleBooking: {
    sectionTitle: 'त्वरित अपॉइंटमेंट बुकिंग',
    sectionSubtitle: '5 आसान चरणों में बुक करें — AI विश्लेषण की आवश्यकता नहीं',
    quickBadge: 'त्वरित बुकिंग',
    steps: {
      details: 'आपका विवरण',
      symptom: 'लक्षण',
      doctor: 'डॉक्टर',
      schedule: 'समय',
      confirm: 'पुष्टि',
    },
    symptomTypeLabel: 'आपको कौन सा लक्षण है?',
    symptomTypeHint: 'नीचे श्रेणी चुनें या अपने लक्षण मैन्युअल टाइप करें',
    manualSymptomLabel: 'अपने लक्षण टाइप करें',
    manualSymptomPlaceholder: 'जैसे: 3 दिन से बुखार और खांसी, चलने पर घुटने में दर्द...',
    orSelectType: 'या लक्षण श्रेणी चुनें',
    symptomTypes: [
      { key: 'cardiology', label: 'सीने में दर्द / हृदय समस्या' },
      { key: 'general', label: 'बुखार / खांसी / फ्लू' },
      { key: 'neurology', label: 'सिरदर्द / माइग्रेन' },
      { key: 'orthopedics', label: 'जोड़ / पीठ दर्द' },
      { key: 'dermatology', label: 'त्वचा पर दाने / खुजली' },
      { key: 'pediatrics', label: 'बच्चे की बीमारी' },
      { key: 'other', label: 'अन्य / सामान्य जांच' },
    ],
    selectDoctor: 'विशेषज्ञ चुनें',
    selectDoctorHint: 'आपके लक्षण से मेल खाते डॉक्टर',
    selectDate: 'तारीख चुनें',
    selectTime: 'समय स्लॉट चुनें',
    noSlots: 'इस तारीख के लिए कोई स्लॉट उपलब्ध नहीं। कृपया दूसरी तारीख चुनें।',
    summaryTitle: 'अपॉइंटमेंट की समीक्षा करें',
    summaryPatient: 'रोगी',
    summarySymptom: 'लक्षण',
    summaryDoctor: 'डॉक्टर',
    summaryDateTime: 'तारीख और समय',
    bookButton: 'अपॉइंटमेंट बुक करें',
    back: 'पीछे',
    next: 'आगे',
  },
  advancedBooking: {
    sectionTitle: 'उन्नत AI बुकिंग',
    sectionSubtitle: 'AI लक्षण विश्लेषण, ट्राइएज स्कोरिंग और विशेषज्ञ सुझाव',
  },
  bookingToggle: {
    selectPrompt: 'चुनें कि आप अपॉइंटमेंट कैसे बुक करना चाहते हैं',
    quickButton: 'त्वरित बुकिंग',
    advancedButton: 'उन्नत बुकिंग',
  },
  appointments: {
    sectionTitle: 'आपके अपॉइंटमेंट',
    sectionSubtitle: 'आगामी और पिछली बुकिंग प्रबंधित करें',
    upcoming: 'आगामी',
    completed: 'पूर्ण',
    cancelled: 'रद्द',
    reschedule: 'पुनर्निर्धारित',
    cancel: 'रद्द करें',
    noAppointments: 'अभी कोई अपॉइंटमेंट नहीं। ऊपर त्वरित या उन्नत बुकिंग से बुक करें।',
    withDoctor: 'के साथ',
  },
  booking: {
    sectionTitle: 'AI स्वास्थ्य सहायक और अपॉइंटमेंट बुकिंग',
    nlpBadge: 'NLP इंजन V4',
    patientName: 'रोगी का पूरा नाम',
    patientNamePlaceholder: 'जैसे आपका नाम',
    mobile: 'रोगी का मोबाइल नंबर',
    mobilePlaceholder: 'जैसे 9876543210',
    mobileError10: 'मोबाइल नंबर ठीक 10 अंकों का होना चाहिए।',
    mobileErrorStart: 'मोबाइल 6-9 से शुरू हो और 10 अंक का हो।',
    complaint: 'अपनी तकलीफ बताएं (क्लिनिकल शिकायत)',
    complaintPlaceholder:
      'जैसे: 3 दिन से बुखार, खांसी और गहरी सांस लेने पर हल्की सीने में जकड़न...',
    sampleHint: '💡 डेमो के लिए नमूना लक्षण चुनें:',
    voiceSimTitle: 'आवाज़ से लक्षण इनपुट सिमुलेट करें',
    alertChannel: 'अलर्ट सूचना चैनल',
    alertSchedule: 'अलर्ट समय अनुसूची',
    channelWhatsApp: 'WhatsApp Business',
    channelSms: 'SMS गेटवे',
    channelVoice: 'AI आवाज आउटबाउंड कॉल',
    analyzeLoading: 'AI लक्षणों को क्लिनिकल ग्रिड में मैप कर रहा है...',
    analyzeButton: 'लक्षण विश्लेषण और विशेषज्ञ सुझाव',
    consoleIdleTitle: 'डायग्नोस्टिक कंसोल निष्क्रिय',
    consoleIdleDesc:
      'बाएं अपने स्वास्थ्य संकेत दर्ज करें और विश्लेषण चलाकर ट्राइएज स्तर और सुझाव अनलॉक करें।',
    assessmentTitle: 'AI डायग्नोस्टिक मूल्यांकन',
    assessmentSubtitle: 'न्यूरल ट्राइएज सुझाव',
    triageLevel: 'ट्राइएज स्तर',
    aiMatchScore: 'AI मैच स्कोर',
    confidenceSuffix: 'विश्वास',
    targetSpecialty: 'लक्ष्य क्लिनिकल विशेषता',
    recommendedSpecialist: 'अनुशंसित विशेषज्ञ',
    selectDate: 'तारीख चुनें',
    selectSlot: 'स्लॉट चुनें',
    uploadLabel: 'मेडिकल PDF, लैब या छवियां अपलोड करें',
    insightsTitle: 'AI डायग्नोस्टिक अंतर्दृष्टि:',
    lockAppointment: 'अपॉइंटमेंट और अलर्ट लॉक करें',
    reset: 'रीसेट',
  },
  samples: [
    {
      label: '🫀 सीने में दर्द (हृदय रोग विशेषज्ञ)',
      text: 'बाएं हाथ में फैलता गंभीर सीने का दर्द और सांस की तकलीफ',
    },
    {
      label: '👁️ धुंधली दृष्टि (नेत्र विशेषज्ञ)',
      text: 'अचानक धुंधली दृष्टि, सूखी आंखें और स्क्रीन के बाद हल्का सिरदर्द',
    },
    {
      label: '🦵 घुटने में अकड़न (ऑर्थोपेडिक)',
      text: 'चलने पर घुटने में दर्द, अकड़न और सूजन',
    },
    {
      label: '🤒 तेज बुखार (आंतरिक चिकित्सा)',
      text: '3 दिन से तेज बुखार, सूखी खांसी और गले में जलन',
    },
    {
      label: '🩹 त्वचा पर दाने (त्वचा विशेषज्ञ)',
      text: 'बांह पर फैलते लाल खुजली वाले दाने और सूखे धब्बे',
    },
    {
      label: '🧠 माइग्रेन (न्यूरोलॉजिस्ट)',
      text: 'एक तरफ तेज धड़कन वाला सिरदर्द और प्रकाश के प्रति संवेदनशीलता',
    },
  ],
  dictatedSymptomText:
    'मुझे अचानक तेज सीने का दर्द है जो बाएं हाथ तक जाता है, ठंडी पसीना और सांस की तकलीफ।',
  reminders: {
    sectionTitle: 'AI स्वचालित रिमाइंडर कंसोल',
    dispatcherBadge: 'डिस्पैचर v2',
    tabWhatsapp: 'WhatsApp',
    tabSms: 'SMS गेटवे',
    tabVoice: 'आउटबाउंड कॉल',
    whatsappSessionsTitle: 'इंटरैक्टिव सैंडबॉक्स सत्र',
    sandboxReady: '● सैंडबॉक्स तैयार',
    logToPrefix: 'को:',
    logAlertSuffix: 'अलर्ट',
    smsLogsTitle: 'आउटबाउंड SMS गेटवे लॉग',
    nexacareOutboundSms: 'नेक्साकेयर आउटबाउंड SMS',
    smsStatusDelivered: 'स्थिति: सफलतापूर्वक डिलीवर',
    smsSentGateway: '✔ गेटवे से भेजा',
    voiceQueueTitle: 'वॉइस रिमाइंडर कतार',
    outboundVoiceTo: 'आउटबाउंड वॉइस एजेंट:',
    doctorPrefix: 'डॉक्टर:',
    callBot: 'बॉट कॉल करें',
    verificationBot: 'नेक्साकेयर सत्यापन बॉट',
    businessAssistant: '● बिजनेस असिस्टेंट',
    sandboxLabel: 'सैंडबॉक्स',
    confirmSlot: '✓ आउटपेशेंट स्लॉट पुष्टि',
    reschedule: '↺ पुनर्निर्धारण',
    cancel: '✗ रद्द',
    selectSessionHint: 'पूर्वावलोकन के लिए बाएं WhatsApp सत्र चुनें।',
    smsGatewayDialer: 'SMS गेटवे डायलर',
    smsGatewayPrefix: 'नेक्साकेयर-अलर्ट गेटवे:',
    smsDemo1:
      '"नमस्ते राहुल, अनुस्मारक: Dr. Alexander Ross के साथ कल 11:00 AM अपॉइंटमेंट है। वाइटल्स के लिए 15 मिनट पहले आएं।"',
    smsDemo2:
      '"नमस्ते राहुल, फॉलो-अप: Dr. Sarah Taylor ने आपके क्लिनिकल वाइटल लोड किए। प्रिस्क्रिप्शन देखें।"',
    smsStatusDeliveredAt: 'स्थिति: डिलीवर (10:30 AM)',
    smsStatusDeliveredDate: 'स्थिति: डिलीवर (18 मई)',
  },
  voice: {
    dialerReadyTitle: 'AI आउटबाउंड डायलर तैयार',
    dialerReadyDesc:
      'किसी भी कतार आइटम पर "बॉट कॉल करें" दबाकर AI कॉल सिमुलेशन शुरू करें।',
    patientLine: 'रोगी लाइन',
    simulatedOutbound: 'आप (सिमुलेटेड आउटबाउंड)',
    statusPrefix: 'स्थिति:',
    duration: 'अवधि',
    voiceInputPlaceholder: 'रोगी की आवाज़ इनपुट सिमुलेट करें...',
    speak: 'बोलें',
    dtmfTitle: 'DTMF कीपैड ट्रिगर',
    press1Confirm: '1 दबाएं - पुष्टि',
    press2Reschedule: '2 दबाएं - पुनर्निर्धारण',
    press3Cancel: '3 दबाएं - रद्द',
    hangUp: 'सिमुलेशन समाप्त करें',
    statusIdle: 'निष्क्रिय',
    statusDialing: 'डायल हो रहा',
    statusConnected: 'कनेक्टेड',
    statusCompleted: 'पूर्ण',
    connecting: 'कनेक्ट हो रहा',
    dialingTerminal: '... रोगी टर्मिनल पर डायल ...',
    greeting: (doctorName: string) =>
      `नमस्ते! मैं नेक्साकेयर AI एजेंट हूँ। ${doctorName} के साथ आपकी आउटपेशेंट अपॉइंटमेंट की पुष्टि के लिए कॉल कर रहा हूँ। 1 पुष्टि, 2 पुनर्निर्धारण, 3 रद्द के लिए दबाएं।`,
    dtmfConfirm:
      'धन्यवाद! आपकी अपॉइंटमेंट पुष्टि हो गई। WhatsApp पर कार्ड भेजा गया। शुभ दिन!',
    dtmfReschedule:
      'समझ गया। पुनर्निर्धारण डैशबोर्ड खोला जा रहा है। नया स्लॉट चुनने के लिए पोर्टल पर जाएं।',
    dtmfCancel:
      'आपके अनुरोध पर अपॉइंटमेंट रद्द कर दी गई। कोई और अलर्ट नहीं भेजा जाएगा।',
    dtmfUnrecognized:
      'इनपुट समझ नहीं आया। 1 पुष्टि, 2 पुनर्निर्धारण, 3 रद्द दबाएं।',
    keypadPressed: (digit: string) => `[कीपैड दबाया: ${digit}]`,
    speechFallback:
      'कृपया सुरक्षित प्रसंस्करण के लिए 1 पुष्टि, 2 पुनर्निर्धारण, या 3 रद्द दबाएं।',
    speechConfirm: 'बढ़िया! अपॉइंटमेंट पुष्टि हो गई। आपका स्लॉट लॉक है।',
    speechCancel: 'रद्दीकरण दर्ज किया। आपका स्लॉट खाली हो जाएगा। अलविदा!',
  },
  healthDashboard: {
    title: 'AI आउटपेशेंट स्वास्थ्य अंतर्दृष्टि',
    subtitle: 'व्यक्तिगत पूर्व-परामर्श पैरामीटर',
    remindersActive: '✔ क्लिनिकल रिमाइंडर सक्रिय',
    remindersBody:
      'आगामी कार्डियोलॉजी परामर्श के लिए WhatsApp डिस्पैच 24 घंटे पहले निर्धारित है। AI रिट्राय डायलिंग सक्रिय है।',
    recommendedActions: 'अनुशंसित आउटपेशेंट कार्य:',
    actionBp: 'दिन में दो बार ब्लड प्रेशर लॉग करें।',
    actionRecords: 'दवाएं, डायग्नोस्टिक स्लिप और पुराने कार्डियोग्राम साथ लाएं।',
    actionFluids: 'AI सुझाव: हेमेटोलॉजी के लिए कम से कम 3L तरल पिएं।',
    followUpTitle: 'फॉलो-अप अलर्ट (AI ऑटो):',
    followUpBody: '10 जून के लिए सामान्य चेकअप फॉलो-अप निर्धारित।',
  },
  emergency: {
    title: 'आपातकालीन संपर्क',
    sosBadge: 'SOS तैयार',
    roleEmergency: '24/7 अस्पताल हेल्पलाइन',
    roleCardiologist: 'प्राथमिक हृदय रोग विशेषज्ञ',
    roleGuardian: 'आपातकालीन अभिभावक',
    call: 'कॉल',
    sosHint:
      'AI SOS: आपातकाल में चैटबॉट खोलकर "EMERGENCY" टाइप करें।',
  },
  healthTips: {
    title: 'AI रोगी स्वास्थ्य सुझाव',
    subtitle: 'लक्षण-जागरूक दैनिक सिफारिशें',
    nlpBadge: 'NLP-संचालित',
    disclaimer:
      '⚠ ये AI-जनित मार्गदर्शन हैं। स्वास्थ्य निर्णय से पहले नेक्साकेयर विशेषज्ञ से परामर्श करें।',
    items: [
      {
        tip: 'किडनी और BP के लिए रोज 8–10 गिलास पानी पिएं।',
        icon: '💧',
        label: 'हाइड्रेशन',
        color: 'cyan',
      },
      {
        tip: 'हृदय स्वास्थ्य के लिए रोज सुबह 30 मिनट टहलें।',
        icon: '🚶',
        label: 'गतिविधि',
        color: 'emerald',
      },
      {
        tip: 'रात को 7–8 घंटे नींद लें; कम नींद से प्रतिरक्षा कमजोर होती है।',
        icon: '😴',
        label: 'नींद',
        color: 'indigo',
      },
      {
        tip: 'सीने में दर्द या सांस की तकलीफ पर तुरंत कार्डियोलॉजिस्ट को बताएं।',
        icon: '🫀',
        label: 'हृदय अलर्ट',
        color: 'rose',
      },
      {
        tip: 'स्वयं दवा न लें; केवल सत्यापित विशेषज्ञ से प्रिस्क्रिप्शन लें।',
        icon: '💊',
        label: 'दवा सुरक्षा',
        color: 'amber',
      },
      {
        tip: '101°F से ऊपर 3+ दिन बुखार हो तो तुरंत परामर्श लें।',
        icon: '🤒',
        label: 'बुखार निगरानी',
        color: 'orange',
      },
      {
        tip: 'हृदय या उच्च BP की दवा पर दिन में दो बार BP मापें।',
        icon: '🩺',
        label: 'BP निगरानी',
        color: 'blue',
      },
      {
        tip: 'अचानक धुंधली दृष्टि — जल्दी नेत्र विभाग से मिलें।',
        icon: '👁️',
        label: 'दृष्टि स्वास्थ्य',
        color: 'violet',
      },
      {
        tip: 'फैलते खुजली वाले दाने — खरोंचें नहीं, त्वचा विशेषज्ञ से मिलें।',
        icon: '🩹',
        label: 'त्वचा अलर्ट',
        color: 'pink',
      },
    ],
  },
  rescheduleModal: {
    title: 'डॉक्टर स्लॉट पुनर्निर्धारित करें',
    newDate: 'नई परामर्श तारीख',
    selectSlot: 'वैकल्पिक स्लॉट चुनें',
    save: 'पुनर्निर्धारण सहेजें',
    cancel: 'रद्द',
  },
  chat: {
    botTitle: 'नेक्साकेयर AI बॉट',
    botSubtitle: 'सक्रिय मेडिकल कंसीयर्ज',
    inputPlaceholder: 'चिकित्सा प्रश्न या स्लॉट समय पूछें...',
    welcome:
      'नमस्ते! मैं नेक्साकेयर का AI मेडिकल कंसीयर्ज हूँ। लक्षण विश्लेषण, विशेषज्ञ मिलान, अपॉइंटमेंट और SMS/WhatsApp रिमाइंडर में मदद कर सकता हूँ। आज कैसे सहायता करूँ?',
    justNow: 'अभी',
    suggestions: [
      'मुझे बुखार और शरीर दर्द है',
      'आपका शीर्ष कार्डियोलॉजिस्ट कौन है?',
      'अपॉइंटमेंट कैसे रद्द करें?',
      'WhatsApp रिमाइंडर सिमुलेट करें',
      'आपके खुलने के समय क्या हैं?',
    ],
    botResponses: {
      symptoms: {
        reply:
          'आपको असुविधा हो सकती है। पोर्टल के ऊपर AI लक्षण चेकर में लक्षण लिखें; इंजन सही विभाग और डॉक्टर सुझाएगा।',
        suggestions: ['सीने के दर्द के लक्षण', 'मौसमी फ्लू लक्षण', 'सभी डॉक्टर'],
      },
      doctors: {
        reply:
          'नेक्साकेयर में Dr. Alexander Ross (कार्डियो), Dr. Sarah Taylor (जनरल), Dr. Lisa Park (न्यूरो), Dr. Emily Chen (बाल रोग) हैं। नीचे बुक करें।',
        suggestions: [
          'Dr. Alexander Ross बुक करें',
          'Dr. Sarah Taylor बुक करें',
          'सभी डॉक्टर',
        ],
      },
      cancelAppt: {
        reply:
          'नीचे अपॉइंटमेंट इतिहास से पुनर्निर्धारण/रद्द करें; AI WhatsApp और SMS अपडेट करेगा।',
        suggestions: ['अपॉइंटमेंट इतिहास', 'नई बुकिंग'],
      },
      reminders: {
        reply:
          'तीन चैनल: SMS, WhatsApp, AI वॉइस कॉल। बुकिंग पर चुनें या नीचे सिमुलेशन आज़माएं।',
        suggestions: ['वॉइस कॉल सिमुलेट', 'WhatsApp सैंडबॉक्स', 'SMS गेटवे'],
      },
      hours: {
        reply:
          'आपातकाल 24/7। OPD सोम–शनि 08:00–20:00। AI सहायक 24/7 बुकिंग के लिए उपलब्ध।',
        suggestions: ['अपॉइंटमेंट बुक', 'उपलब्ध डॉक्टर'],
      },
      default: {
        reply:
          'मैं बुकिंग, लक्षण, पुनर्निर्धारण और SMS/WhatsApp/वॉइस सिमुलेशन में मदद कर सकता हूँ। आगे क्या करें?',
        suggestions: ['लक्षण चेकर', 'डॉक्टर देखें', 'आउटबाउंड कॉल'],
      },
    },
  },
  toasts: {
    symptomDone: 'AI लक्षण प्रोफाइलिंग उच्च विश्वास के साथ पूर्ण!',
    nameRequired: 'त्रुटि: बुकिंग के लिए रोगी का पूरा नाम आवश्यक है।',
    mobileInvalid:
      'त्रुटि: मोबाइल 6, 7, 8 या 9 से शुरू हो और ठीक 10 अंक का हो।',
    booked: (doctor: string) =>
      `AI ने ${doctor} के साथ आपकी अपॉइंटमेंट सफलतापूर्वक निर्धारित की!`,
    cancelled: 'अपॉइंटमेंट सफलतापूर्वक रद्द।',
    rescheduled: 'अपॉइंटमेंट सफलतापूर्वक पुनर्निर्धारित।',
    whatsappConfirmed: 'WhatsApp स्थिति पुष्टि में अपडेट।',
    whatsappCancelled: 'WhatsApp के माध्यम से अपॉइंटमेंट रद्द।',
    dictatedAdded: 'डिक्टेटेड सिमुलेशन लक्षण जोड़े गए!',
    sampleLoaded: (label: string) => `नमूना लोड: "${label}"`,
    fileUploaded: (name: string) => `दस्तावेज़ "${name}" सफलतापूर्वक अपलोड!`,
  },
  whatsappReplies: {
    confirmed:
      '✓ पुष्टि! आपका स्लॉट लॉक है। AI वॉइस रिट्राय कॉल नहीं करेगा।',
    cancelled: '✗ रद्द। क्लिनिकल स्लॉट खाली।',
    rescheduling: '↺ पुनर्निर्धारण शुरू। मोडल पर नया स्लॉट चुनें।',
  },
  status: {
    urgency: {
      Low: 'कम',
      Medium: 'मध्यम',
      High: 'उच्च',
      Critical: 'गंभीर',
    },
    reminder: {
      Sent: 'भेजा',
      Delivered: 'डिलीवर',
      Read: 'पढ़ा',
      Confirmed: 'पुष्टि',
      Rescheduled: 'पुनर्निर्धारित',
      Cancelled: 'रद्द',
      Failed: 'विफल',
    },
  },
  schedules: [
    { value: '24 hours before', label: '24 घंटे पहले' },
    { value: '12 hours before', label: '12 घंटे पहले' },
    { value: '4 hours before', label: '4 घंटे पहले' },
    { value: '2 hours before', label: '2 घंटे पहले' },
    { value: '1 hour before', label: '1 घंटे पहले' },
  ],
  generated: {
    reminderWhatsapp: (doctor: string, date: string, slot: string) =>
      `नमस्ते! अनुस्मारक: ${doctor} के साथ ${date} को ${slot} पर अपॉइंटमेंट। जवाब: ✓ पुष्टि, ↺ पुनर्निर्धारण, ✗ रद्द।`,
    reminderSms: (doctor: string, date: string, slot: string) =>
      `नेक्साकेयर अलर्ट: ${doctor} के साथ ${date} ${slot} पर अपॉइंटमेंट।`,
    cancelConfirmation: (doctor: string, date: string) =>
      `नेक्साकेयर पुष्टि: ${doctor} के साथ ${date} की अपॉइंटमेंट रद्द।`,
    rescheduleUpdate: (doctor: string, date: string, slot: string) =>
      `नेक्साकेयर अपडेट: ${doctor} की अपॉइंटमेंट ${date} ${slot} पर पुनर्निर्धारित।`,
    defaultSymptoms: 'मानक चिकित्सा जांच और स्वास्थ्य निगरानी।',
    patientPortalYou: 'आप (रोगी पोर्टल)',
  },
  common: {
    percent: '%',
  },
} satisfies PatientAIAssistantTranslations;

export default hindiTranslation;
