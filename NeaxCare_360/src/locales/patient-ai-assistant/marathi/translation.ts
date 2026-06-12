import type { PatientAIAssistantTranslations } from '../types';

const marathiTranslation = {
  header: {
    badge: '360 AI',
    subtitle: 'स्वतंत्र रुग्ण AI सहायक पोर्टल',
    dispatch: 'AI आरोग्य डिस्पॅच सक्रिय',
    langEn: 'English',
    langHi: 'हिंदी',
    langMr: 'मराठी',
  },
  hero: {
    tag: 'आधुनिक बाह्य रुग्ण सहायक',
    title: 'AI आरोग्य सहायक',
    description:
      'AI सहाय्याने स्मार्ट अपॉइंटमेंट बुक करा. लक्षणे, तज्ञ सूचना आणि WhatsApp/SMS अलर्ट सेट करा.',
    clinicalAgentTitle: 'नेक्साकेअर क्लिनिकल एजंट',
    clinicalAgentDesc:
      'माझी न्यूरल प्रणाली तक्रारी समजून सेकंदात स्लॉट मॅप करते.',
    chatWithBot: 'एजंट बॉटशी चॅट करा',
  },
  simpleBooking: {
    sectionTitle: 'जलद अपॉइंटमेंट बुकिंग',
    sectionSubtitle: '5 सोप्या पायऱ्यांमध्ये बुक करा — AI विश्लेषणाची गरज नाही',
    quickBadge: 'जलद बुकिंग',
    steps: {
      details: 'तुमचे तपशील',
      symptom: 'लक्षण',
      doctor: 'डॉक्टर',
      schedule: 'वेळापत्रक',
      confirm: 'पुष्टी',
    },
    symptomTypeLabel: 'तुम्हाला कोणते लक्षण आहे?',
    symptomTypeHint: 'खाली श्रेणी निवडा किंवा लक्षणे मॅन्युअली टाइप करा',
    manualSymptomLabel: 'तुमची लक्षणे टाइप करा',
    manualSymptomPlaceholder: 'उदा: 3 दिवस ताप आणि खोकला, चालताना गुडघ्यात दुखणे...',
    orSelectType: 'किंवा लक्षण श्रेणी निवडा',
    symptomTypes: [
      { key: 'cardiology', label: 'छातीत दुखणे / हृदय समस्या' },
      { key: 'general', label: 'ताप / खोकला / फ्लू' },
      { key: 'neurology', label: 'डोकेदुखी / मायग्रेन' },
      { key: 'orthopedics', label: 'सांधे / पाठदुखी' },
      { key: 'dermatology', label: 'त्वचेवर पुरळ / खाज' },
      { key: 'pediatrics', label: 'मुलाची आजारपण' },
      { key: 'other', label: 'इतर / सामान्य तपासणी' },
    ],
    selectDoctor: 'तज्ञ निवडा',
    selectDoctorHint: 'तुमच्या लक्षणाशी जुळणारे डॉक्टर',
    selectDate: 'तारीख निवडा',
    selectTime: 'वेळ स्लॉट निवडा',
    noSlots: 'या तारखेसाठी स्लॉट उपलब्ध नाहीत. कृपया दुसरी तारीख निवडा.',
    summaryTitle: 'अपॉइंटमेंटचे पुनरावलोकन करा',
    summaryPatient: 'रुग्ण',
    summarySymptom: 'लक्षण',
    summaryDoctor: 'डॉक्टर',
    summaryDateTime: 'तारीख आणि वेळ',
    bookButton: 'अपॉइंटमेंट बुक करा',
    back: 'मागे',
    next: 'पुढे',
  },
  advancedBooking: {
    sectionTitle: 'प्रगत AI बुकिंग',
    sectionSubtitle: 'AI लक्षण विश्लेषण, ट्रायज स्कोअरिंग आणि तज्ञ शिफारसी',
  },
  bookingToggle: {
    selectPrompt: 'अपॉइंटमेंट कसे बुक करायचे ते निवडा',
    quickButton: 'जलद बुकिंग',
    advancedButton: 'प्रगत बुकिंग',
  },
  appointments: {
    sectionTitle: 'तुमचे अपॉइंटमेंट',
    sectionSubtitle: 'आगामी आणि मागील बुकिंग व्यवस्थापित करा',
    upcoming: 'आगामी',
    completed: 'पूर्ण',
    cancelled: 'रद्द',
    reschedule: 'पुन्हा वेळ ठरवा',
    cancel: 'रद्द करा',
    noAppointments: 'अद्याप अपॉइंटमेंट नाहीत. वर जलद किंवा प्रगत बुकिंग वापरा.',
    withDoctor: 'सोबत',
  },
  booking: {
    sectionTitle: 'AI आरोग्य सहायक आणि अपॉइंटमेंट बुकिंग',
    nlpBadge: 'NLP इंजिन V4',
    patientName: 'रुग्णाचे पूर्ण नाव',
    patientNamePlaceholder: 'उदा. तुमचे नाव',
    mobile: 'रुग्णाचा मोबाइल क्रमांक',
    mobilePlaceholder: 'उदा. 9876543210',
    mobileError10: 'मोबाइल क्रमांक नेमके 10 अंकी असावा.',
    mobileErrorStart: 'मोबाइल 6-9 ने सुरू होऊन 10 अंकी असावा.',
    complaint: 'तुमची तक्रार सांगा (क्लिनिकल तक्रार)',
    complaintPlaceholder:
      'उदा: 3 दिवस ताप, खोकला आणि खोल श्वासावर छातीत हलकी जाणवणूक...',
    sampleHint: '💡 डेमोसाठी नमुना लक्षणे निवडा:',
    voiceSimTitle: 'आवाजाने लक्षणे इनपुट सिम्युलेट करा',
    alertChannel: 'अलर्ट सूचना चॅनेल',
    alertSchedule: 'अलर्ट वेळापत्रक',
    channelWhatsApp: 'WhatsApp Business',
    channelSms: 'SMS गेटवे',
    channelVoice: 'AI व्हॉइस आउटबाउंड कॉल',
    analyzeLoading: 'AI लक्षणे क्लिनिकल ग्रिडमध्ये मॅप करत आहे...',
    analyzeButton: 'लक्षणे विश्लेषण आणि तज्ञ सूचना',
    consoleIdleTitle: 'डायग्नोस्टिक कन्सोल निष्क्रिय',
    consoleIdleDesc:
      'डावीकडे आरोग्य निर्देशक भरा आणि विश्लेषण चालवून ट्रायज स्तर आणि शिफारसी अनलॉक करा.',
    assessmentTitle: 'AI डायग्नोस्टिक मूल्यांकन',
    assessmentSubtitle: 'न्यूरल ट्रायज शिफारसी',
    triageLevel: 'ट्रायज स्तर',
    aiMatchScore: 'AI मॅच स्कोअर',
    confidenceSuffix: 'विश्वास',
    targetSpecialty: 'लक्ष्य क्लिनिकल विशेषता',
    recommendedSpecialist: 'शिफारस केलेले तज्ञ',
    selectDate: 'तारीख निवडा',
    selectSlot: 'स्लॉट निवडा',
    uploadLabel: 'वैद्यकीय PDF, लॅब किंवा प्रतिमा अपलोड करा',
    insightsTitle: 'AI डायग्नोस्टिक अंतर्दृष्टी:',
    lockAppointment: 'अपॉइंटमेंट आणि अलर्ट लॉक करा',
    reset: 'रीसेट',
  },
  samples: [
    {
      label: '🫀 छातीत दुखणे (हृदयरोग तज्ञ)',
      text: 'डाव्या हातात पसरणारे तीव्र छातीत दुखणे आणि श्वास त्रास',
    },
    {
      label: '👁️ धूसर दृष्टी (नेत्रतज्ञ)',
      text: 'अचानक धूसर दृष्टी, कोरडे डोळे आणि स्क्रीननंतर हलका डोकेदुखी',
    },
    {
      label: '🦵 गुडघ्यात कडकपणा (ऑर्थोपेडिक)',
      text: 'चालताना गुडघ्यात दुखणे, कडकपणा आणि सूज',
    },
    {
      label: '🤒 उच्च ताप (इंटर्नल मेडिसिन)',
      text: '3 दिवस उच्च ताप, कोरडा खोकला आणि घशात जळजळ',
    },
    {
      label: '🩹 त्वचेवर पुरळ (त्वचाविज्ञ)',
      text: 'वरच्या भागावर पसरणारे लाल खाजणारे पुरळ',
    },
    {
      label: '🧠 मायग्रेन (न्यूरोलॉजिस्ट)',
      text: 'एक बाजू तीव्र धडधडणारे डोकेदुखी आणि प्रकाशप्रति संवेदनशीलता',
    },
  ],
  dictatedSymptomText:
    'अचानक तीव्र छातीत दुखणे डाव्या हातापर्यंत, थंड घाम आणि श्वास त्रास.',
  reminders: {
    sectionTitle: 'AI स्वयंचलित रिमाइंडर कन्सोल',
    dispatcherBadge: 'डिस्पॅचर v2',
    tabWhatsapp: 'WhatsApp',
    tabSms: 'SMS गेटवे',
    tabVoice: 'आउटबाउंड कॉल',
    whatsappSessionsTitle: 'इंटरॅक्टिव्ह सॅंडबॉक्स सत्रे',
    sandboxReady: '● सॅंडबॉक्स तयार',
    logToPrefix: 'प्रति:',
    logAlertSuffix: 'अलर्ट',
    smsLogsTitle: 'आउटबाउंड SMS गेटवे लॉग',
    nexacareOutboundSms: 'नेक्साकेअर आउटबाउंड SMS',
    smsStatusDelivered: 'स्थिती: यशस्वी डिलिव्हर',
    smsSentGateway: '✔ गेटवे पाठवले',
    voiceQueueTitle: 'व्हॉइस रिमाइंडर रांग',
    outboundVoiceTo: 'आउटबाउंड व्हॉइस एजंट:',
    doctorPrefix: 'डॉक्टर:',
    callBot: 'बॉट कॉल करा',
    verificationBot: 'नेक्साकेअर सत्यापन बॉट',
    businessAssistant: '● बिझनेस असिस्टंट',
    sandboxLabel: 'सॅंडबॉक्स',
    confirmSlot: '✓ आउटपेशंट स्लॉट पुष्टी',
    reschedule: '↺ पुनर्नियोजन',
    cancel: '✗ रद्द',
    selectSessionHint: 'पूर्वावलोकनासाठी डावीकडे WhatsApp सत्र निवडा.',
    smsGatewayDialer: 'SMS गेटवे डायलर',
    smsGatewayPrefix: 'नेक्साकेअर-अलर्ट गेटवे:',
    smsDemo1:
      '"नमस्कार राहुल, स्मरणपत्र: Dr. Alexander Ross सोबत उद्या 11:00 AM अपॉइंटमेंट. वाइटल्ससाठी 15 मिनिटे आधी या."',
    smsDemo2:
      '"नमस्कार राहुल, फॉलो-अप: Dr. Sarah Taylor ने क्लिनिकल वाइटल लोड केले. प्रिस्क्रिप्शन पहा."',
    smsStatusDeliveredAt: 'स्थिती: डिलिव्हर (10:30 AM)',
    smsStatusDeliveredDate: 'स्थिती: डिलिव्हर (18 मे)',
  },
  voice: {
    dialerReadyTitle: 'AI आउटबाउंड डायलर तयार',
    dialerReadyDesc:
      'कोणत्याही रांग आयटमवर "बॉट कॉल करा" दाबून AI कॉल सिम्युलेशन सुरू करा.',
    patientLine: 'रुग्ण लाइन',
    simulatedOutbound: 'तुम्ही (सिम्युलेटेड आउटबाउंड)',
    statusPrefix: 'स्थिती:',
    duration: 'कालावधी',
    voiceInputPlaceholder: 'रुग्णाचा आवाज इनपुट सिम्युलेट करा...',
    speak: 'बोला',
    dtmfTitle: 'DTMF कीपॅड ट्रिगर',
    press1Confirm: '1 दाबा - पुष्टी',
    press2Reschedule: '2 दाबा - पुनर्नियोजन',
    press3Cancel: '3 दाबा - रद्द',
    hangUp: 'सिम्युलेशन समाप्त',
    statusIdle: 'निष्क्रिय',
    statusDialing: 'डायल होत आहे',
    statusConnected: 'कनेक्टेड',
    statusCompleted: 'पूर्ण',
    connecting: 'कनेक्ट होत आहे',
    dialingTerminal: '... रुग्ण टर्मिनलवर डायल ...',
    greeting: (doctorName: string) =>
      `नमस्कार! मी नेक्साकेअर AI एजंट. ${doctorName} सोबतच्या आउटपेशंट अपॉइंटमेंटची पुष्टी. 1 पुष्टी, 2 पुनर्नियोजन, 3 रद्द.`,
    dtmfConfirm:
      'धन्यवाद! अपॉइंटमेंट पुष्टी झाली. WhatsApp वर कार्ड पाठवले. शुभ दिवस!',
    dtmfReschedule:
      'समजले. पुनर्नियोजन डॅशबोर्ड उघडत आहे. नवीन स्लॉट निवडण्यासाठी पोर्टलवर जा.',
    dtmfCancel:
      'तुमच्या विनंतीवर अपॉइंटमेंट रद्द. पुढील अलर्ट पाठवले जाणार नाहीत.',
    dtmfUnrecognized:
      'इनपुट ओळखले नाही. 1 पुष्टी, 2 पुनर्नियोजन, 3 रद्द दाबा.',
    keypadPressed: (digit: string) => `[कीपॅड: ${digit}]`,
    speechFallback:
      'सुरक्षित प्रक्रियेसाठी 1 पुष्टी, 2 पुनर्नियोजन किंवा 3 रद्द दाबा.',
    speechConfirm: 'उत्तम! अपॉइंटमेंट पुष्टी. स्लॉट लॉक झाला.',
    speechCancel: 'रद्दीकरण नोंदवले. स्लॉट मोकळा होईल. निरोप!',
  },
  healthDashboard: {
    title: 'AI आउटपेशंट आरोग्य अंतर्दृष्टी',
    subtitle: 'वैयक्तिकृत पूर्व-सल्ला मापदंड',
    remindersActive: '✔ क्लिनिकल रिमाइंडर सक्रिय',
    remindersBody:
      'आगामी कार्डियोलॉजी सल्ल्यासाठी WhatsApp डिस्पॅच 24 तास आधी. AI रिट्राय डायलिंग सक्रिय.',
    recommendedActions: 'शिफारस केलेली कृती:',
    actionBp: 'दिवसातून दोनदा रक्तदाब मोजा.',
    actionRecords: 'औषधे, डायग्नोस्टिक स्लिप आणि जुने कार्डियोग्राम आणा.',
    actionFluids: 'AI सूचना: हेमेटोलॉजीसाठी किमान 3L द्रव प्या.',
    followUpTitle: 'फॉलो-अप अलर्ट (AI ऑटो):',
    followUpBody: '10 जून साठी सामान्य तपासणी फॉलो-अप नियोजित.',
  },
  emergency: {
    title: 'आपत्कालीन संपर्क',
    sosBadge: 'SOS तयार',
    roleEmergency: '24/7 रुग्णालय हेल्पलाइन',
    roleCardiologist: 'प्राथमिक हृदयरोग तज्ञ',
    roleGuardian: 'आपत्कालीन पालक',
    call: 'कॉल',
    sosHint:
      'AI SOS: आपत्कालात चॅटबॉट उघडून "EMERGENCY" टाइप करा.',
  },
  healthTips: {
    title: 'AI रुग्ण आरोग्य सूचना',
    subtitle: 'लक्षण-जागरूक दैनंदिन शिफारसी',
    nlpBadge: 'NLP-सक्षम',
    disclaimer:
      '⚠ ह्या AI-निर्मित मार्गदर्शन आहेत. आरोग्य निर्णयापूर्वी नेक्साकेअर तज्ञांचा सल्ला घ्या.',
    items: [
      {
        tip: 'मूत्रपिंड आणि BP साठी दररोज 8–10 ग्लास पाणी.',
        icon: '💧',
        label: 'हायड्रेशन',
        color: 'cyan',
      },
      {
        tip: 'हृदय आरोग्यासाठी दररोज सकाळी 30 मिनिटे चाला.',
        icon: '🚶',
        label: 'उच्चालन',
        color: 'emerald',
      },
      {
        tip: 'रात्री 7–8 तास झोप; कमी झोपेत प्रतिकारशक्ती कमी होते.',
        icon: '😴',
        label: 'झोप',
        color: 'indigo',
      },
      {
        tip: 'छातीत दुखणे किंवा श्वास त्रास — लगेच कार्डियोलॉजिस्टला सांगा.',
        icon: '🫀',
        label: 'हृदय अलर्ट',
        color: 'rose',
      },
      {
        tip: 'स्वत: औषध घेऊ नका; फक्त सत्यापित तज्ञाकडून प्रिस्क्रिप्शन.',
        icon: '💊',
        label: 'औषध सुरक्षा',
        color: 'amber',
      },
      {
        tip: '101°F वर 3+ दिवस ताप — लगेच सल्ला घ्या.',
        icon: '🤒',
        label: 'ताप निरीक्षण',
        color: 'orange',
      },
      {
        tip: 'हृदय किंवा उच्च BP औषधावर दिवसातून दोनदा BP मोजा.',
        icon: '🩺',
        label: 'BP निरीक्षण',
        color: 'blue',
      },
      {
        tip: 'अचानक धूसर दृष्टी — लवकर नेत्र विभागात जा.',
        icon: '👁️',
        label: 'दृष्टी आरोग्य',
        color: 'violet',
      },
      {
        tip: 'पसरणारे खाजणारे पुरळ — खाजवू नका, त्वचाविज्ञाकडे जा.',
        icon: '🩹',
        label: 'त्वचा अलर्ट',
        color: 'pink',
      },
    ],
  },
  rescheduleModal: {
    title: 'डॉक्टर स्लॉट पुनर्नियोजित करा',
    newDate: 'नवीन सल्ला तारीख',
    selectSlot: 'पर्यायी स्लॉट निवडा',
    save: 'पुनर्नियोजन जतन करा',
    cancel: 'रद्द',
  },
  chat: {
    botTitle: 'नेक्साकेअर AI बॉट',
    botSubtitle: 'सक्रिय वैद्यकीय कंसीयर्ज',
    inputPlaceholder: 'वैद्यकीय प्रश्न किंवा स्लॉट वेळ विचारा...',
    welcome:
      'नमस्कार! मी नेक्साकेअरचा AI वैद्यकीय कंसीयर्ज. लक्षणे, तज्ञ, अपॉइंटमेंट आणि SMS/WhatsApp रिमाइंडरमध्ये मदत करू शकतो. आज कशी मदत?',
    justNow: 'आत्ताच',
    suggestions: [
      'मला ताप आणि शरीरदुखी आहे',
      'तुमचा शीर्ष कार्डियोलॉजिस्ट कोण?',
      'अपॉइंटमेंट कसे रद्द करावे?',
      'WhatsApp रिमाइंडर सिम्युलेट करा',
      'उघडण्याची वेळ काय?',
    ],
    botResponses: {
      symptoms: {
        reply:
          'तुम्हाला अस्वस्थता असू शकते. पोर्टलवरील AI लक्षण चेकरमध्ये लक्षणे लिहा; इंजिन योग्य विभाग आणि डॉक्टर सुचवेल.',
        suggestions: ['छातीत दुखण्याची लक्षणे', 'हंगामी फ्लू', 'सर्व डॉक्टर'],
      },
      doctors: {
        reply:
          'नेक्साकेअरमध्ये Dr. Alexander Ross (कार्डियो), Dr. Sarah Taylor (जनरल), Dr. Lisa Park (न्यूरो), Dr. Emily Chen (बालरोग) आहेत. खाली बुक करा.',
        suggestions: [
          'Dr. Alexander Ross बुक',
          'Dr. Sarah Taylor बुक',
          'सर्व डॉक्टर',
        ],
      },
      cancelAppt: {
        reply:
          'खाली अपॉइंटमेंट इतिहासातून पुनर्नियोजन/रद्द करा; AI WhatsApp आणि SMS अपडेट करेल.',
        suggestions: ['अपॉइंटमेंट इतिहास', 'नवीन बुकिंग'],
      },
      reminders: {
        reply:
          'तीन चॅनेल: SMS, WhatsApp, AI व्हॉइस कॉल. बुकिंगवर निवडा किंवा खाली सिम्युलेशन.',
        suggestions: ['व्हॉइस कॉल', 'WhatsApp सॅंडबॉक्स', 'SMS गेटवे'],
      },
      hours: {
        reply:
          'आपत्काल 24/7. OPD सोम–शनि 08:00–20:00. AI सहायक 24/7 बुकिंगसाठी.',
        suggestions: ['अपॉइंटमेंट बुक', 'उपलब्ध डॉक्टर'],
      },
      default: {
        reply:
          'मी बुकिंग, लक्षणे, पुनर्नियोजन आणि SMS/WhatsApp/व्हॉइस सिम्युलेशनमध्ये मदत करू शकतो. पुढे काय?',
        suggestions: ['लक्षण चेकर', 'डॉक्टर पहा', 'आउटबाउंड कॉल'],
      },
    },
  },
  toasts: {
    symptomDone: 'AI लक्षण प्रोफाइलिंग उच्च विश्वासाने पूर्ण!',
    nameRequired: 'त्रुटी: बुकिंगसाठी रुग्णाचे पूर्ण नाव आवश्यक.',
    mobileInvalid:
      'त्रुटी: मोबाइल 6, 7, 8 किंवा 9 ने सुरू होऊन नेमके 10 अंकी.',
    booked: (doctor: string) =>
      `AI ने ${doctor} सोबत अपॉइंटमेंट यशस्वी नियोजित केले!`,
    cancelled: 'अपॉइंटमेंट यशस्वी रद्द.',
    rescheduled: 'अपॉइंटमेंट यशस्वी पुनर्नियोजित.',
    whatsappConfirmed: 'WhatsApp स्थिती पुष्टी अपडेट.',
    whatsappCancelled: 'WhatsApp द्वारे अपॉइंटमेंट रद्द.',
    dictatedAdded: 'डिक्टेटेड सिम्युलेशन लक्षणे जोडली!',
    sampleLoaded: (label: string) => `नमुना लोड: "${label}"`,
    fileUploaded: (name: string) => `दस्तऐवज "${name}" यशस्वी अपलोड!`,
  },
  whatsappReplies: {
    confirmed:
      '✓ पुष्टी! स्लॉट लॉक. AI व्हॉइस रिट्राय कॉल नाही.',
    cancelled: '✗ रद्द. क्लिनिकल स्लॉट मोकळा.',
    rescheduling: '↺ पुनर्नियोजन सुरू. मोडलवर नवीन स्लॉट निवडा.',
  },
  status: {
    urgency: {
      Low: 'कमी',
      Medium: 'मध्यम',
      High: 'उच्च',
      Critical: 'गंभीर',
    },
    reminder: {
      Sent: 'पाठवले',
      Delivered: 'डिलिव्हर',
      Read: 'वाचले',
      Confirmed: 'पुष्टी',
      Rescheduled: 'पुनर्नियोजित',
      Cancelled: 'रद्द',
      Failed: 'अयशस्वी',
    },
  },
  schedules: [
    { value: '24 hours before', label: '24 तास आधी' },
    { value: '12 hours before', label: '12 तास आधी' },
    { value: '4 hours before', label: '4 तास आधी' },
    { value: '2 hours before', label: '2 तास आधी' },
    { value: '1 hour before', label: '1 तास आधी' },
  ],
  generated: {
    reminderWhatsapp: (doctor: string, date: string, slot: string) =>
      `नमस्कार! स्मरणपत्र: ${doctor} सोबत ${date} रोजी ${slot} वाजता. उत्तर: ✓ पुष्टी, ↺ पुनर्नियोजन, ✗ रद्द.`,
    reminderSms: (doctor: string, date: string, slot: string) =>
      `नेक्साकेअर अलर्ट: ${doctor} सोबत ${date} ${slot} अपॉइंटमेंट.`,
    cancelConfirmation: (doctor: string, date: string) =>
      `नेक्साकेअर पुष्टी: ${doctor} सोबत ${date} अपॉइंटमेंट रद्द.`,
    rescheduleUpdate: (doctor: string, date: string, slot: string) =>
      `नेक्साकेअर अपडेट: ${doctor} अपॉइंटमेंट ${date} ${slot} वर पुनर्नियोजित.`,
    defaultSymptoms: 'मानक वैद्यकीय तपासणी आणि आरोग्य निरीक्षण.',
    patientPortalYou: 'तुम्ही (रुग्ण पोर्टल)',
  },
  common: {
    percent: '%',
  },
} satisfies PatientAIAssistantTranslations;

export default marathiTranslation;
