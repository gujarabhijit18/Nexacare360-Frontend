export interface NurseTranslations {
  // Common
  common: {
    all: string;
    status: string;
    actions: string;
    cancel: string;
    save: string;
    confirm: string;
    delete: string;
    edit: string;
    view: string;
    refresh: string;
    syncing: string;
    loading: string;
    search: string;
    priority: string;
    notes: string;
    doctor: string;
    nurse: string;
    ward: string;
    bed: string;
    room: string;
    date: string;
    time: string;
    none: string;
  };

  // Dashboard
  dashboard: {
    stationTitle: string;
    activeShift: string;
    wardTitle: string;
    codeBlue: string;
    assignedPatients: string;
    todaysPatients: string;
    criticalPatients: string;
    pendingMeds: string;
    doctorTasks: string;
    occupiedBeds: string;
    availableBeds: string;
    totalBedCapacity: string;
    tabAllWorkspace: string;
    tabAssignedInpatients: string;
    tabUpcomingMeds: string;
    tabRecentActivities: string;
    tabBedCensus: string;
    searchPatientsPlaceholder: string;
    searchMedsPlaceholder: string;
    searchActivitiesPlaceholder: string;
    allTriage: string;
    critical: string;
    stable: string;
    observation: string;
    dueSoon: string;
    scheduled: string;
    heartRate: string;
    bloodPressure: string;
    spo2Level: string;
    temperature: string;
    quickLinksTitle: string;
    medicationsLink: string;
    tasksLink: string;
    labLink: string;
    commLink: string;
    shiftRosterLink: string;
    vitalsLink: string;
  };

  // Medications Page
  medications: {
    pageTitle: string;
    pageSubtitle: string;
    recordNewPrescription: string;
    totalPrescriptions: string;
    totalPrescriptionsHint: string;
    givenToday: string;
    givenTodayHint: string;
    pendingDue: string;
    pendingDueHint: string;
    missedDoses: string;
    missedDosesHint: string;
    tabSchedule: string;
    tabPrescriptions: string;
    searchPlaceholder: string;
    filterAll: string;
    filterDue: string;
    filterGiven: string;
    filterMissed: string;
    thLogId: string;
    thMedicationId: string;
    thPatient: string;
    thMedicineDosage: string;
    thScheduledTime: string;
    thGivenBy: string;
    thGivenTime: string;
    thStatus: string;
    thActions: string;
    emptyDosesTitle: string;
    emptyDosesSubtitle: string;
    btnGiveDose: string;
    btnMarkMissed: string;
    statusAdministered: string;
    statusDueSoon: string;
    statusMissed: string;
    statusScheduled: string;
  };

  // Vitals Page
  // Vitals Page
  vitals: {
    pageTitle: string;
    pageSubtitle: string;
    recordVitals: string;
    totalInpatients: string;
    totalInpatientsHint: string;
    assignedToYou: string;
    assignedToYouHint: string;
    criticalWatchlist: string;
    criticalWatchlistHint: string;
    todaysChecks: string;
    todaysChecksHint: string;
    recordedVitals: string;
    recordedVitalsHint: string;
    telemetryAlerts: string;
    telemetryAlertsHint: string;
    tabPatientRoster: string;
    tabVitalsLog: string;
    patientRosterTitle: string;
    vitalsHistoryTitle: string;
    quickPresets: string;
    presetNormal: string;
    presetFever: string;
    presetTachycardia: string;
    presetLowSpo2: string;
    presetZero: string;
    modalTitle: string;
    tempLabel: string;
    bpLabel: string;
    pulseLabel: string;
    spo2Label: string;
    notesLabel: string;
    selectPatient: string;
    saveVitals: string;
    thPatient: string;
    thBed: string;
    thTemperature: string;
    thBp: string;
    thPulse: string;
    thSpo2: string;
    thRecordedAt: string;
    thStatus: string;
    thAdmissionStatus: string;
    thLatestVitals: string;
    thOptionRecord: string;
    thDutyNurse: string;
    thActions: string;
    btnUpdate: string;
    btnDelete: string;
    btnView: string;
  };

  // Tasks Page
  tasks: {
    pageTitle: string;
    pageSubtitle: string;
    addTask: string;
    totalTasks: string;
    totalTasksHint: string;
    pendingTasks: string;
    pendingTasksHint: string;
    inProgressTasks: string;
    inProgressTasksHint: string;
    completedTasks: string;
    completedTasksHint: string;
    delayedTasks: string;
    delayedTasksHint: string;
    thTitle: string;
    thPatient: string;
    thNurse: string;
    thTaskType: string;
    thScheduledDue: string;
    thPriority: string;
    thDueDate: string;
    thStatus: string;
    thNotes: string;
    thActions: string;
    btnMarkComplete: string;
    btnMarkDelayed: string;
  };

  // Shifts Page
  shifts: {
    pageTitle: string;
    pageSubtitle: string;
    recordAttendance: string;
    scheduledShifts: string;
    scheduledShiftsHint: string;
    daysPresent: string;
    daysPresentHint: string;
    handoverNotes: string;
    handoverNotesHint: string;
    currentStatus: string;
    currentStatusHint: string;
    activeAssignment: string;
    todaysAttendance: string;
    checkInDuty: string;
    checkOutDuty: string;
    checkInAgain: string;
    attendanceLogTitle: string;
    thDate: string;
    thCheckIn: string;
    thCheckOut: string;
    thShift: string;
    thWard: string;
    thStatus: string;
    thNotes: string;
    thSource: string;
    saveHandoverNote: string;
    supervisorNote: string;
    activeShiftSynced: string;
  };

  // Lab Page
  lab: {
    pageTitle: string;
    pageSubtitle: string;
    collectSample: string;
    refreshLabData: string;
    pendingCollection: string;
    pendingCollectionHint: string;
    samplesCollected: string;
    samplesCollectedHint: string;
    statEmergency: string;
    statEmergencyHint: string;
    totalReports: string;
    totalReportsHint: string;
    completedApproved: string;
    completedApprovedHint: string;
    pendingVerification: string;
    pendingVerificationHint: string;
    criticalAbnormal: string;
    criticalAbnormalHint: string;
    tabRequests: string;
    tabReports: string;
    thOrderId: string;
    thPatient: string;
    thTest: string;
    thSpecimen: string;
    thPriority: string;
    thStatus: string;
    thActions: string;
    thReportNumber: string;
    thOrderedBy: string;
    thResult: string;
    thDate: string;
    btnViewDetails: string;
  };

  // Communication Page
  communication: {
    pageTitle: string;
    pageSubtitle: string;
    sendMessage: string;
    patientUpdates: string;
    physicianComm: string;
    sendMsgPlaceholder: string;
    btnSend: string;
    recordClinicalUpdate: string;
    selectPatient: string;
    severity: string;
    updatePlaceholder: string;
    btnSendUpdate: string;
    btnTriggerCodeBlue: string;
    channelPhysicians: string;
    channelStaff: string;
    channelEmergency: string;
  };
}

export const englishTranslations: NurseTranslations = {
  common: {
    all: 'All',
    status: 'Status',
    actions: 'Actions',
    cancel: 'Cancel',
    save: 'Save',
    confirm: 'Confirm',
    delete: 'Delete',
    edit: 'Edit',
    view: 'View',
    refresh: 'Refresh',
    syncing: 'Syncing...',
    loading: 'Loading...',
    search: 'Search...',
    priority: 'Priority',
    notes: 'Clinical Notes',
    doctor: 'Doctor',
    nurse: 'Nurse',
    ward: 'Ward',
    bed: 'Bed',
    room: 'Room',
    date: 'Date',
    time: 'Time',
    none: 'None',
  },
  dashboard: {
    stationTitle: 'Nurse Station & Clinical Inpatient Workspace',
    activeShift: 'Active Shift',
    wardTitle: 'Ward',
    codeBlue: 'Emergency Code Blue',
    assignedPatients: 'Assigned Patients',
    todaysPatients: "Today's Patients",
    criticalPatients: 'Critical Patients',
    pendingMeds: 'Pending Meds',
    doctorTasks: 'Doctor Tasks',
    occupiedBeds: 'Occupied Beds',
    availableBeds: 'Available Beds',
    totalBedCapacity: 'Total Bed Capacity',
    tabAllWorkspace: 'All Workspace (Live)',
    tabAssignedInpatients: 'Assigned Inpatients',
    tabUpcomingMeds: 'Upcoming Meds',
    tabRecentActivities: 'Recent Shift Activities',
    tabBedCensus: 'Bed Census',
    searchPatientsPlaceholder: 'Search inpatients by name, code, ward, or doctor...',
    searchMedsPlaceholder: 'Search upcoming medications by patient, medicine...',
    searchActivitiesPlaceholder: 'Search shift activity logs...',
    allTriage: 'All Triage',
    critical: 'Critical',
    stable: 'Stable',
    observation: 'Observation',
    dueSoon: 'Due Soon',
    scheduled: 'Scheduled',
    heartRate: 'Heart Rate',
    bloodPressure: 'Blood Pressure',
    spo2Level: 'SpO2 Level',
    temperature: 'Temperature',
    quickLinksTitle: 'Clinical Quick Navigation',
    medicationsLink: 'Medications',
    tasksLink: 'Tasks & Orders',
    labLink: 'Lab & Diagnostics',
    commLink: 'Communication',
    shiftRosterLink: 'Shift Roster',
    vitalsLink: 'Vitals Telemetry',
  },
  medications: {
    pageTitle: 'Medication Management Station',
    pageSubtitle: 'View prescribed medicines, active schedules, administer doses through the table, and track logs',
    recordNewPrescription: 'Record New Prescription',
    totalPrescriptions: 'TOTAL PRESCRIPTIONS',
    totalPrescriptionsHint: 'Active prescription records',
    givenToday: 'GIVEN TODAY',
    givenTodayHint: 'Doses administered today',
    pendingDue: 'PENDING / DUE DOSES',
    pendingDueHint: 'Awaiting nurse action',
    missedDoses: 'MISSED DOSES',
    missedDosesHint: 'Missed/delayed doses',
    tabSchedule: 'Active Medication Schedule',
    tabPrescriptions: 'Active Prescriptions',
    searchPlaceholder: 'Search patient, medicine, IDs...',
    filterAll: 'All',
    filterDue: 'Due',
    filterGiven: 'Given',
    filterMissed: 'Missed',
    thLogId: 'LOG ID',
    thMedicationId: 'MEDICATION ID',
    thPatient: 'PATIENT',
    thMedicineDosage: 'MEDICINE & DOSAGE',
    thScheduledTime: 'SCHEDULED TIME',
    thGivenBy: 'GIVEN BY',
    thGivenTime: 'GIVEN TIME',
    thStatus: 'STATUS',
    thActions: 'ACTIONS',
    emptyDosesTitle: 'No scheduled medication doses found',
    emptyDosesSubtitle: 'All data is fetched from the server. Click "+ Record New Prescription" to add a prescription.',
    btnGiveDose: 'Administer',
    btnMarkMissed: 'Mark Missed',
    statusAdministered: 'Administered',
    statusDueSoon: 'Due Soon',
    statusMissed: 'Missed',
    statusScheduled: 'Scheduled',
  },
  vitals: {
    pageTitle: 'Vitals Monitoring',
    pageSubtitle: 'Record patient vitals, maintain clinical observation logs, and manage vital sign histories',
    recordVitals: 'Record Vitals',
    totalInpatients: 'Total Inpatients',
    totalInpatientsHint: 'Active ward register',
    assignedToYou: 'Assigned To You',
    assignedToYouHint: 'Under direct clinical care',
    criticalWatchlist: 'Critical Watchlist',
    criticalWatchlistHint: 'Immediate observation required',
    todaysChecks: "Today's Checks",
    todaysChecksHint: 'Recorded in past 24 hrs',
    recordedVitals: 'Recorded Vitals',
    recordedVitalsHint: 'Total logs recorded',
    telemetryAlerts: 'Telemetry Alerts',
    telemetryAlertsHint: 'Abnormal readings',
    tabPatientRoster: 'Record Vitals (Patient Roster)',
    tabVitalsLog: 'Recorded Vitals Log',
    patientRosterTitle: 'Patient Roster for Vitals Recording',
    vitalsHistoryTitle: 'Recorded Patient Vitals History Log',
    quickPresets: 'Quick Presets:',
    presetNormal: 'Normal',
    presetFever: 'Fever (38.8°C)',
    presetTachycardia: 'Tachycardia',
    presetLowSpo2: 'Low SpO2 (89%)',
    presetZero: 'Zero (0)',
    modalTitle: 'Record Patient Vitals',
    tempLabel: 'Temperature',
    bpLabel: 'Blood Pressure',
    pulseLabel: 'Pulse Rate (bpm)',
    spo2Label: 'Oxygen Saturation (SpO2 %)',
    notesLabel: 'Clinical Notes (Optional)',
    selectPatient: 'Select Patient',
    saveVitals: 'Record Vitals',
    thPatient: 'Patient Name',
    thBed: 'Bed / Room',
    thTemperature: 'Temperature',
    thBp: 'Blood Pressure',
    thPulse: 'Pulse Rate',
    thSpo2: 'SpO2',
    thRecordedAt: 'Recorded At',
    thStatus: 'Status',
    thAdmissionStatus: 'Admission Status',
    thLatestVitals: 'Latest Recorded Vitals',
    thOptionRecord: 'Option for Vital Recording',
    thDutyNurse: 'Duty Nurse',
    thActions: 'Actions',
    btnUpdate: 'Update',
    btnDelete: 'Delete',
    btnView: 'View',
  },
  tasks: {
    pageTitle: 'Daily Nursing Tasks',
    pageSubtitle: 'Manage nursing procedures, patient care checklists, and duty schedules',
    addTask: 'Add Task',
    totalTasks: 'Total Tasks',
    totalTasksHint: 'Assigned for current shift',
    pendingTasks: 'Pending Tasks',
    pendingTasksHint: 'Awaiting execution',
    inProgressTasks: 'In Progress',
    inProgressTasksHint: 'Currently being performed',
    completedTasks: 'Completed',
    completedTasksHint: 'Successfully executed',
    delayedTasks: 'Delayed',
    delayedTasksHint: 'Requires priority triage',
    thTitle: 'Task Title',
    thPatient: 'Patient',
    thNurse: 'Nurse Name',
    thTaskType: 'Task Type',
    thScheduledDue: 'Scheduled / Due',
    thPriority: 'Priority',
    thDueDate: 'Due Date',
    thStatus: 'Status',
    thNotes: 'Description / Notes',
    thActions: 'Actions',
    btnMarkComplete: 'Done',
    btnMarkDelayed: 'Delay',
  },
  shifts: {
    pageTitle: 'Nurse Shift Management',
    pageSubtitle: 'Live shift scheduling, real-time attendance check-in/out, and clinical handover coordination',
    recordAttendance: 'Record Attendance',
    scheduledShifts: 'Scheduled Shifts',
    scheduledShiftsHint: 'Duty rotations scheduled',
    daysPresent: 'Days Present',
    daysPresentHint: 'This month attendance',
    handoverNotes: 'Handover Notes',
    handoverNotesHint: 'Shift handoff entries',
    currentStatus: 'Current Status',
    currentStatusHint: 'Live duty status',
    activeAssignment: 'Active Assignment',
    todaysAttendance: "Today's Attendance",
    checkInDuty: 'Record Attendance (Check In)',
    checkOutDuty: 'Record Attendance (Check Out)',
    checkInAgain: 'Record Attendance (Check In Again)',
    attendanceLogTitle: 'Attendance Log & Check-In History',
    thDate: 'Attendance Date',
    thCheckIn: 'Check In',
    thCheckOut: 'Check Out',
    thShift: 'Shift',
    thWard: 'Ward / Unit',
    thStatus: 'Status',
    thNotes: 'Notes',
    thSource: 'Source',
    saveHandoverNote: 'Save & Dispatch Handover Note',
    supervisorNote: 'Supervisor Note',
    activeShiftSynced: 'Active Shift Synced',
  },
  lab: {
    pageTitle: 'Lab & Diagnostic Reports',
    pageSubtitle: 'View and track laboratory test requests, bedside specimen collections, and diagnostic reports',
    collectSample: 'Collect Sample',
    refreshLabData: 'Refresh Lab Data',
    pendingCollection: 'Pending Collection',
    pendingCollectionHint: 'Bedside specimens needed',
    samplesCollected: 'Samples Collected',
    samplesCollectedHint: 'Dispatched to lab',
    statEmergency: 'STAT / Emergency',
    statEmergencyHint: 'Critical priority orders',
    totalReports: 'Total Lab Reports',
    totalReportsHint: 'All generated reports',
    completedApproved: 'Completed & Approved',
    completedApprovedHint: 'Verified results',
    pendingVerification: 'Pending Verification',
    pendingVerificationHint: 'Awaiting pathologist signoff',
    criticalAbnormal: 'Critical / Abnormal',
    criticalAbnormalHint: 'Critical clinical panic values',
    tabRequests: 'Test Requests',
    tabReports: 'Lab Reports',
    thOrderId: 'Order ID',
    thPatient: 'Patient Details',
    thTest: 'Test & Instructions',
    thSpecimen: 'Specimen',
    thPriority: 'Priority',
    thStatus: 'Status',
    thActions: 'Actions',
    thReportNumber: 'Report #',
    thOrderedBy: 'Investigation & Doctor',
    thResult: 'Result / Findings',
    thDate: 'Date',
    btnViewDetails: 'View Details',
  },
  communication: {
    pageTitle: 'Nurse Clinical Communication',
    pageSubtitle: 'Real-time clinical messaging, physician queries, and department updates',
    sendMessage: 'Send Message',
    patientUpdates: 'Record Patient Update',
    physicianComm: 'Physician Communication',
    sendMsgPlaceholder: 'Transmit message to physician team...',
    btnSend: 'Send',
    recordClinicalUpdate: 'Record Patient Clinical Update',
    selectPatient: 'Select Patient',
    severity: 'Severity',
    updatePlaceholder: 'Patient status update for doctor...',
    btnSendUpdate: 'Send Update to Backend',
    btnTriggerCodeBlue: 'Trigger Emergency Code Blue Alert',
    channelPhysicians: 'Physicians Team',
    channelStaff: 'Duty Nursing Staff',
    channelEmergency: 'Emergency & ICU Care',
  },
};

export const hindiTranslations: NurseTranslations = {
  common: {
    all: 'सभी',
    status: 'स्थिति',
    actions: 'कार्रवाई',
    cancel: 'रद्द करें',
    save: 'सहेजें',
    confirm: 'पुष्टि करें',
    delete: 'हटाएं',
    edit: 'संपादित करें',
    view: 'देखें',
    refresh: 'रिफ्रेश',
    syncing: 'सिंक हो रहा है...',
    loading: 'लोड हो रहा है...',
    search: 'खोजें...',
    priority: 'प्राथमिकता',
    notes: 'क्लिनिकल नोट्स',
    doctor: 'डॉक्टर',
    nurse: 'नर्स',
    ward: 'वार्ड',
    bed: 'बेड',
    room: 'कमरा',
    date: 'तारीख',
    time: 'समय',
    none: 'कोई नहीं',
  },
  dashboard: {
    stationTitle: 'नर्स स्टेशन एवं क्लिनिकल इनपेशेंट कार्यक्षेत्र',
    activeShift: 'सक्रिय शिफ्ट',
    wardTitle: 'वार्ड',
    codeBlue: 'इमरजेंसी कोड ब्लू',
    assignedPatients: 'सौंपे गए रोगी',
    todaysPatients: 'आज के रोगी',
    criticalPatients: 'गंभीर रोगी',
    pendingMeds: 'लंबित दवाएं',
    doctorTasks: 'डॉक्टर निर्देश',
    occupiedBeds: 'भरे हुए बेड',
    availableBeds: 'उपलब्ध बेड',
    totalBedCapacity: 'कुल बेड क्षमता',
    tabAllWorkspace: 'संपूर्ण कार्यक्षेत्र (लाइव)',
    tabAssignedInpatients: 'सौंपे गए इनपेशेंट',
    tabUpcomingMeds: 'आगामी दवाएं',
    tabRecentActivities: 'हाल की शिफ्ट गतिविधियां',
    tabBedCensus: 'बेड जनगणना',
    searchPatientsPlaceholder: 'नाम, कोड, वार्ड या डॉक्टर द्वारा रोगी खोजें...',
    searchMedsPlaceholder: 'रोगी या दवा द्वारा आगामी खुराक खोजें...',
    searchActivitiesPlaceholder: 'शिफ्ट गतिविधि लॉग खोजें...',
    allTriage: 'सभी वर्गीकरण',
    critical: 'गंभीर (क्रिटिकल)',
    stable: 'स्थिर (स्टेबल)',
    observation: 'निगरानी में',
    dueSoon: 'शीघ्र देय',
    scheduled: 'शेड्यूल किया गया',
    heartRate: 'हृदय गति (हार्ट रेट)',
    bloodPressure: 'रक्तचाप (बीपी)',
    spo2Level: 'ऑक्सीजन स्तर (SpO2)',
    temperature: 'तापमान',
    quickLinksTitle: 'क्लिनिकल त्वरित नेविगेशन',
    medicationsLink: 'दवाएं',
    tasksLink: 'कार्य और निर्देश',
    labLink: 'लैब और रिपोर्ट्स',
    commLink: 'संचार',
    shiftRosterLink: 'शिफ्ट रोस्टर',
    vitalsLink: 'वाइटल्स टेलीमेट्री',
  },
  medications: {
    pageTitle: 'दवा प्रबंधन स्टेशन (Medication Station)',
    pageSubtitle: 'निर्धारित दवाएं, सक्रिय शेड्यूल देखें, तालिका के माध्यम से खुराक दें और लॉग ट्रैक करें',
    recordNewPrescription: '+ नया नुस्खा जोड़ें',
    totalPrescriptions: 'कुल नुस्खे (प्रिस्क्रिप्शन)',
    totalPrescriptionsHint: 'सक्रिय प्रिस्क्रिप्शन रिकॉर्ड',
    givenToday: 'आज दी गई खुराक',
    givenTodayHint: 'आज प्रशासित की गई खुराक',
    pendingDue: 'लंबित / देय खुराक',
    pendingDueHint: 'नर्स कार्रवाई प्रतीक्षित',
    missedDoses: 'छूटी हुई खुराक',
    missedDosesHint: 'छूटी या विलंबित खुराक',
    tabSchedule: 'सक्रिय दवा शेड्यूल',
    tabPrescriptions: 'सक्रिय प्रिस्क्रिप्शन्स',
    searchPlaceholder: 'रोगी, दवा, आईडी खोजें...',
    filterAll: 'सभी',
    filterDue: 'देय',
    filterGiven: 'दी गई',
    filterMissed: 'छूटी हुई',
    thLogId: 'लॉग आईडी',
    thMedicationId: 'दवा आईडी',
    thPatient: 'रोगी का नाम',
    thMedicineDosage: 'दवा और खुराक',
    thScheduledTime: 'निर्धारित समय',
    thGivenBy: 'नर्स का नाम',
    thGivenTime: 'देने का समय',
    thStatus: 'स्थिति',
    thActions: 'कार्रवाई',
    emptyDosesTitle: 'कोई निर्धारित दवा खुराक नहीं मिली',
    emptyDosesSubtitle: 'सभी डेटा सर्वर से प्राप्त किया गया है। नया नुस्खा जोड़ने के लिए "+ नया नुस्खा जोड़ें" पर क्लिक करें।',
    btnGiveDose: 'खुराक दें',
    btnMarkMissed: 'छूटा हुआ चिह्नित करें',
    statusAdministered: 'दी गई',
    statusDueSoon: 'शीघ्र देय',
    statusMissed: 'छूट गई',
    statusScheduled: 'शेड्यूल किया गया',
  },
  vitals: {
    pageTitle: 'वाइटल्स निगरानी (Vitals Monitoring)',
    pageSubtitle: 'रोगी के वाइटल्स रिकॉर्ड करें, क्लिनिकल अवलोकन लॉग बनाए रखें और इतिहास देखें',
    recordVitals: '+ वाइटल्स रिकॉर्ड करें',
    totalInpatients: 'कुल भर्ती रोगी',
    totalInpatientsHint: 'सक्रिय वार्ड रजिस्टर',
    assignedToYou: 'आपको सौंपे गए',
    assignedToYouHint: 'प्रत्यक्ष क्लिनिकल देखरेख में',
    criticalWatchlist: 'गंभीर वॉचलिस्ट',
    criticalWatchlistHint: 'तत्काल अवलोकन आवश्यक',
    todaysChecks: 'आज की जांचें',
    todaysChecksHint: 'पिछले 24 घंटों में दर्ज',
    recordedVitals: 'दर्ज वाइटल्स',
    recordedVitalsHint: 'कुल दर्ज लॉग रिकॉर्ड',
    telemetryAlerts: 'टेलीमेट्री अलर्ट',
    telemetryAlertsHint: 'असामान्य रीडिंग',
    tabPatientRoster: 'वाइटल्स दर्ज करें (रोगी सूची)',
    tabVitalsLog: 'दर्ज वाइटल्स लॉग',
    patientRosterTitle: 'वाइटल्स रिकॉर्डिंग हेतु रोगी सूची',
    vitalsHistoryTitle: 'दर्ज रोगी वाइटल्स इतिहास लॉग',
    quickPresets: 'त्वरित प्रीसेट:',
    presetNormal: 'सामान्य (Normal)',
    presetFever: 'बुखार (38.8°C)',
    presetTachycardia: 'टैचीकार्डिया',
    presetLowSpo2: 'कम SpO2 (89%)',
    presetZero: 'शून्य (0)',
    modalTitle: 'रोगी वाइटल्स रिकॉर्ड करें',
    tempLabel: 'तापमान',
    bpLabel: 'रक्तचाप (BP)',
    pulseLabel: 'पल्स रेट (bpm)',
    spo2Label: 'ऑक्सीजन संतृप्ति (SpO2 %)',
    notesLabel: 'क्लिनिकल नोट्स (वैकल्पिक)',
    selectPatient: 'रोगी चुनें',
    saveVitals: 'वाइटल्स सुरक्षित करें',
    thPatient: 'रोगी का नाम',
    thBed: 'बेड / कमरा',
    thTemperature: 'तापमान',
    thBp: 'रक्तचाप (BP)',
    thPulse: 'पल्स रेट',
    thSpo2: 'SpO2',
    thRecordedAt: 'दर्ज समय',
    thStatus: 'स्थिति',
    thAdmissionStatus: 'भर्ती स्थिति',
    thLatestVitals: 'नवीनतम दर्ज वाइटल्स',
    thOptionRecord: 'वाइटल रिकॉर्डिंग विकल्प',
    thDutyNurse: 'ड्यूटी नर्स',
    thActions: 'कार्रवाई (Actions)',
    btnUpdate: 'अपडेट करें',
    btnDelete: 'हटाएं',
    btnView: 'देखें',
  },
  tasks: {
    pageTitle: 'दैनिक नर्सिंग कार्य (Nursing Tasks)',
    pageSubtitle: 'नर्सिंग प्रक्रियाएं, रोगी देखभाल चेकलिस्ट और ड्यूटी शेड्यूल प्रबंधित करें',
    addTask: '+ नया कार्य जोड़ें',
    totalTasks: 'कुल कार्य',
    totalTasksHint: 'वर्तमान शिफ्ट के लिए सौंपे गए',
    pendingTasks: 'लंबित कार्य',
    pendingTasksHint: 'निष्पादन प्रतीक्षित',
    inProgressTasks: 'प्रगति पर',
    inProgressTasksHint: 'वर्तमान में किए जा रहे कार्य',
    completedTasks: 'पूर्ण कार्य',
    completedTasksHint: 'सफलतापूर्वक संपन्न',
    delayedTasks: 'विलंबित कार्य',
    delayedTasksHint: 'प्राथमिकता कार्रवाई आवश्यक',
    thTitle: 'कार्य शीर्षक',
    thPatient: 'रोगी',
    thNurse: 'नर्स का नाम',
    thTaskType: 'कार्य का प्रकार',
    thScheduledDue: 'निर्धारित / देय समय',
    thPriority: 'प्राथमिकता',
    thDueDate: 'नियत तारीख',
    thStatus: 'स्थिति',
    thNotes: 'विवरण / नोट्स',
    thActions: 'कार्रवाई',
    btnMarkComplete: 'पूर्ण करें',
    btnMarkDelayed: 'विलंबित करें',
  },
  shifts: {
    pageTitle: 'नर्स शिफ्ट प्रबंधन (Shift Management)',
    pageSubtitle: 'लाइव शिफ्ट शेड्यूलिंग, वास्तविक समय उपस्थिति चेक-इन/आउट और क्लिनिकल हैंडओवर',
    recordAttendance: 'उपस्थिति दर्ज करें (Record Attendance)',
    scheduledShifts: 'शेड्यूल शिफ्ट',
    scheduledShiftsHint: 'ड्यूटी रोटेशन निर्धारित',
    daysPresent: 'उपस्थिति दिन',
    daysPresentHint: 'इस माह की कुल उपस्थिति',
    handoverNotes: 'हैंडओवर नोट्स',
    handoverNotesHint: 'शिफ्ट हैंडऑफ़ प्रविष्टियां',
    currentStatus: 'वर्तमान स्थिति',
    currentStatusHint: 'लाइव ड्यूटी स्थिति',
    activeAssignment: 'सक्रिय असाइनमेंट',
    todaysAttendance: 'आज की उपस्थिति',
    checkInDuty: 'उपस्थिति दर्ज करें (चेक इन)',
    checkOutDuty: 'उपस्थिति दर्ज करें (चेक आउट)',
    checkInAgain: 'पुनः चेक इन करें',
    attendanceLogTitle: 'उपस्थिति लॉग एवं चेक-इन इतिहास',
    thDate: 'तारीख',
    thCheckIn: 'चेक इन समय',
    thCheckOut: 'चेक आउट समय',
    thShift: 'शिफ्ट',
    thWard: 'वॉर्ड / यूनिट',
    thStatus: 'स्थिति',
    thNotes: 'नोट्स',
    thSource: 'स्रोत',
    saveHandoverNote: 'हैंडओवर नोट सहेजें व भेजें',
    supervisorNote: 'पर्यवेक्षक नोट',
    activeShiftSynced: 'सक्रिय शिफ्ट सिंक हुई',
  },
  lab: {
    pageTitle: 'लैब और डायग्नोस्टिक रिपोर्ट',
    pageSubtitle: 'प्रयोगशाला परीक्षण अनुरोध, बेडसाइड नमूना संग्रह और डायग्नोस्टिक रिपोर्ट ट्रैक करें',
    collectSample: 'नमूना एकत्र करें',
    refreshLabData: 'लैब डेटा रिफ्रेश करें',
    pendingCollection: 'लंबित नमूना संग्रह',
    pendingCollectionHint: 'बेडसाइड नमूने आवश्यक',
    samplesCollected: 'एकत्रित नमूने',
    samplesCollectedHint: 'लैब को भेजे गए',
    statEmergency: 'आपातकालीन / STAT',
    statEmergencyHint: 'गंभीर प्राथमिकता परीक्षण',
    totalReports: 'कुल लैब रिपोर्ट',
    totalReportsHint: 'सभी उत्पन्न रिपोर्ट',
    completedApproved: 'पूर्ण एवं स्वीकृत',
    completedApprovedHint: 'सत्यापित परिणाम',
    pendingVerification: 'सत्यापन लंबित',
    pendingVerificationHint: 'पैथोलॉजिस्ट हस्ताक्षर प्रतीक्षारत',
    criticalAbnormal: 'गंभीर / असामान्य',
    criticalAbnormalHint: 'गंभीर नैदानिक अलार्म मान',
    tabRequests: 'परीक्षण अनुरोध',
    tabReports: 'लैब रिपोर्ट',
    thOrderId: 'ऑर्डर आईडी',
    thPatient: 'रोगी विवरण',
    thTest: 'परीक्षण एवं निर्देश',
    thSpecimen: 'नमूना',
    thPriority: 'प्राथमिकता',
    thStatus: 'स्थिति',
    thActions: 'कार्रवाई',
    thReportNumber: 'रिपोर्ट #',
    thOrderedBy: 'जांच एवं डॉक्टर',
    thResult: 'परिणाम / निष्कर्ष',
    thDate: 'दिनांक',
    btnViewDetails: 'विवरण देखें',
  },
  communication: {
    pageTitle: 'नर्स क्लिनिकल संचार',
    pageSubtitle: 'वास्तविक समय क्लिनिकल संदेश, डॉक्टर प्रश्न और विभाग अपडेट',
    sendMessage: 'संदेश भेजें',
    patientUpdates: 'रोगी अपडेट दर्ज करें',
    physicianComm: 'चिकित्सक संचार (Physician Communication)',
    sendMsgPlaceholder: 'चिकित्सक टीम को संदेश भेजें...',
    btnSend: 'भेजें',
    recordClinicalUpdate: 'रोगी क्लिनिकल स्थिति दर्ज करें',
    selectPatient: 'रोगी चुनें',
    severity: 'गंभीरता (Severity)',
    updatePlaceholder: 'डॉक्टर के लिए रोगी स्थिति अपडेट...',
    btnSendUpdate: 'अपडेट सर्वर पर भेजें',
    btnTriggerCodeBlue: 'आपातकालीन कोड ब्लू अलर्ट जारी करें',
    channelPhysicians: 'चिकित्सक टीम',
    channelStaff: 'ड्यूटी नर्सिंग स्टाफ',
    channelEmergency: 'आपातकालीन एवं आईसीयू केयर',
  },
};

export const marathiTranslations: NurseTranslations = {
  common: {
    all: 'सर्व',
    status: 'स्थिती',
    actions: 'कृती',
    cancel: 'रद्द करा',
    save: 'जतन करा',
    confirm: 'पुष्टी करा',
    delete: 'हटवा',
    edit: 'संपादित करा',
    view: 'पहा',
    refresh: 'रिफ्रेश',
    syncing: 'सिंक होत आहे...',
    loading: 'लोड होत आहे...',
    search: 'शोधा...',
    priority: 'प्राधान्यता',
    notes: 'क्लिनिकल नोंदी',
    doctor: 'डॉक्टर',
    nurse: 'परिचारिका (नर्स)',
    ward: 'वॉर्ड',
    bed: 'बेड',
    room: 'खोली',
    date: 'तारीख',
    time: 'वेळ',
    none: 'काहीही नाही',
  },
  dashboard: {
    stationTitle: 'परिचारिका केंद्र आणि क्लिनिकल इनपेशंट कार्यक्षेत्र',
    activeShift: 'सक्रिय शिफ्ट',
    wardTitle: 'वॉर्ड',
    codeBlue: 'आणीबाणी कोड ब्लू',
    assignedPatients: 'नेमून दिलेले रुग्ण',
    todaysPatients: 'आजचे रुग्ण',
    criticalPatients: 'गंभीर रुग्ण',
    pendingMeds: 'प्रलंबित औषधे',
    doctorTasks: 'डॉक्टरांचे निर्देश',
    occupiedBeds: 'भरलेले बेड',
    availableBeds: 'उपलब्ध बेड',
    totalBedCapacity: 'एकूण बेड क्षमता',
    tabAllWorkspace: 'संपूर्ण कार्यक्षेत्र (थेट)',
    tabAssignedInpatients: 'दाखल केलेले रुग्ण',
    tabUpcomingMeds: 'आगामी औषधे',
    tabRecentActivities: 'अलीकडील शिफ्ट हालचाली',
    tabBedCensus: 'बेड जनगणना',
    searchPatientsPlaceholder: 'नाव, कोड, वॉर्ड किंवा डॉक्टरांद्वारे रुग्ण शोधा...',
    searchMedsPlaceholder: 'रुग्ण किंवा औषधांनुसार आगामी डोस शोधा...',
    searchActivitiesPlaceholder: 'शिफ्ट क्रियाकलाप नोंदी शोधा...',
    allTriage: 'सर्व वर्गीकरण',
    critical: 'गंभीर (क्रिटिकल)',
    stable: 'स्थिर (स्टेबल)',
    observation: 'निरीक्षणाखाली',
    dueSoon: 'लवकरच देय',
    scheduled: 'नियोजित',
    heartRate: 'हृदयाचे ठोके (हार्ट रेट)',
    bloodPressure: 'रक्तदाब (बीपी)',
    spo2Level: 'ऑक्सिजन पातळी (SpO2)',
    temperature: 'तापमान',
    quickLinksTitle: 'क्लिनिकल जलद नेव्हिगेशन',
    medicationsLink: 'औषधे',
    tasksLink: 'कामे आणि निर्देश',
    labLink: 'लॅब आणि अहवाल',
    commLink: 'संवाद',
    shiftRosterLink: 'शिफ्ट वेळापत्रक',
    vitalsLink: 'व्हायटल्स टेलिमेट्री',
  },
  medications: {
    pageTitle: 'औषध व्यवस्थापन केंद्र (Medication Station)',
    pageSubtitle: 'ठरवून दिलेली औषधे, सक्रिय वेळापत्रक पहा, तक्त्याद्वारे डोस द्या आणि नोंदी ट्रॅक करा',
    recordNewPrescription: '+ नवीन प्रिस्क्रिप्शन जोडा',
    totalPrescriptions: 'एकूण प्रिस्क्रिप्शन्स',
    totalPrescriptionsHint: 'सक्रिय प्रिस्क्रिप्शन नोंदी',
    givenToday: 'आज दिलेले डोस',
    givenTodayHint: 'आज प्रत्यक्ष दिलेले औषध डोस',
    pendingDue: 'प्रलंबित / देय डोस',
    pendingDueHint: 'परिचारिका कृती प्रतीक्षेत',
    missedDoses: 'चुकलेले डोस',
    missedDosesHint: 'चुकलेले किंवा उशिराचे डोस',
    tabSchedule: 'सक्रिय औषध वेळापत्रक',
    tabPrescriptions: 'सक्रिय प्रिस्क्रिप्शन्स',
    searchPlaceholder: 'रुग्ण, औषध, आयडी शोधा...',
    filterAll: 'सर्व',
    filterDue: 'देय',
    filterGiven: 'दिलेले',
    filterMissed: 'चुकलेले',
    thLogId: 'लॉग आयडी',
    thMedicationId: 'औषध आयडी',
    thPatient: 'रुग्णाचे नाव',
    thMedicineDosage: 'औषध आणि डोस',
    thScheduledTime: 'नियोजित वेळ',
    thGivenBy: 'परिचारिकेचे नाव',
    thGivenTime: 'दिलेली वेळ',
    thStatus: 'स्थिती',
    thActions: 'कृती',
    emptyDosesTitle: 'कोणतेही नियोजित औषध डोस आढळले नाहीत',
    emptyDosesSubtitle: 'सर्व डेटा सर्व्हरवरून प्राप्त केला आहे. नवीन औषध जोडण्यासाठी "+ नवीन प्रिस्क्रिप्शन जोडा" वर क्लिक करा.',
    btnGiveDose: 'डोस द्या',
    btnMarkMissed: 'चुकले म्हणून नोंदवा',
    statusAdministered: 'दिले गेले',
    statusDueSoon: 'लवकरच देय',
    statusMissed: 'चुकले',
    statusScheduled: 'नियोजित',
  },
  vitals: {
    pageTitle: 'व्हायटल्स निरीक्षण (Vitals Monitoring)',
    pageSubtitle: 'रुग्णाचे व्हायटल्स नोंदवा, क्लिनिकल निरीक्षण नोंदी ठेवा आणि इतिहास व्यवस्थापित करा',
    recordVitals: '+ व्हायटल्स नोंदवा',
    totalInpatients: 'एकूण दाखल रुग्ण',
    totalInpatientsHint: 'सक्रिय वॉर्ड रजिस्टर',
    assignedToYou: 'तुम्हाला नेमून दिलेले',
    assignedToYouHint: 'थेट क्लिनिकल देखरेखीखाली',
    criticalWatchlist: 'गंभीर वॉचलिस्ट',
    criticalWatchlistHint: 'तातडीचे निरीक्षण आवश्यक',
    todaysChecks: 'आजच्या तपासण्या',
    todaysChecksHint: 'मागील २४ तासांत नोंदवलेले',
    recordedVitals: 'नोंदवलेले व्हायटल्स',
    recordedVitalsHint: 'एकूण नोंदवलेल्या नोंदी',
    telemetryAlerts: 'टेलिमेट्री अलर्ट',
    telemetryAlertsHint: 'असामान्य वाचन',
    tabPatientRoster: 'व्हायटल्स नोंदवा (रुग्ण यादी)',
    tabVitalsLog: 'नोंदवलेले व्हायटल्स लॉग',
    patientRosterTitle: 'व्हायटल्स नोंदणीसाठी रुग्ण यादी',
    vitalsHistoryTitle: 'नोंदवलेला रुग्ण व्हायटल्स इतिहास लॉग',
    quickPresets: 'जलद प्रीसेट:',
    presetNormal: 'सामान्य (Normal)',
    presetFever: 'ताप (38.8°C)',
    presetTachycardia: 'टॅकीकार्डिया',
    presetLowSpo2: 'कमी SpO2 (89%)',
    presetZero: 'शून्य (0)',
    modalTitle: 'रुग्ण व्हायटल्स नोंदवा',
    tempLabel: 'तापमान',
    bpLabel: 'रक्तदाब (BP)',
    pulseLabel: 'नाडीचे ठोके (bpm)',
    spo2Label: 'ऑक्सिजन पातळी (SpO2 %)',
    notesLabel: 'क्लिनिकल नोंदी (पर्यायी)',
    selectPatient: 'रुग्ण निवडा',
    saveVitals: 'व्हायटल्स जतन करा',
    thPatient: 'रुग्णाचे नाव',
    thBed: 'बेड / खोली',
    thTemperature: 'तापमान',
    thBp: 'रक्तदाब (BP)',
    thPulse: 'नाडीचे ठोके',
    thSpo2: 'SpO2',
    thRecordedAt: 'नोंदवलेली वेळ',
    thStatus: 'स्थिती',
    thAdmissionStatus: 'प्रवेश स्थिती',
    thLatestVitals: 'नवीनतम नोंदवलेले व्हायटल्स',
    thOptionRecord: 'व्हायटल्स नोंदणी पर्याय',
    thDutyNurse: 'ड्युटी परिचारिका',
    thActions: 'कृती (Actions)',
    btnUpdate: 'अपडेट करा',
    btnDelete: 'हटवा',
    btnView: 'पहा',
  },
  tasks: {
    pageTitle: 'दैनंदिन परिचारिका कामे (Nursing Tasks)',
    pageSubtitle: 'नर्सिंग प्रक्रिया, रुग्ण काळजी चेकलिस्ट आणि ड्युटी वेळापत्रक व्यवस्थापित करा',
    addTask: '+ काम जोडा',
    totalTasks: 'एकूण कामे',
    totalTasksHint: 'चालू शिफ्टसाठी नेमून दिलेली',
    pendingTasks: 'प्रलंबित कामे',
    pendingTasksHint: 'पूर्ण करणे बाकी',
    inProgressTasks: 'प्रगतीपथावर',
    inProgressTasksHint: 'सध्या चालू असलेली कामे',
    completedTasks: 'पूर्ण झालेली',
    completedTasksHint: 'यशस्वीरित्या पूर्ण झालेली कामे',
    delayedTasks: 'उशिराची कामे',
    delayedTasksHint: 'तातडीने लक्ष देणे आवश्यक',
    thTitle: 'कामाचे नाव',
    thPatient: 'रुग्ण',
    thNurse: 'परिचारिकेचे नाव',
    thTaskType: 'कामाचा प्रकार',
    thScheduledDue: 'नियोजित / देय वेळ',
    thPriority: 'प्राधान्यता',
    thDueDate: 'मुदत तारीख',
    thStatus: 'स्थिती',
    thNotes: 'तपशील / नोंदी',
    thActions: 'कृती',
    btnMarkComplete: 'पूर्ण करा',
    btnMarkDelayed: 'उशीर नोंदवा',
  },
  shifts: {
    pageTitle: 'शिफ्ट व्यवस्थापन (Shift Management)',
    pageSubtitle: 'थेट शिफ्ट वेळापत्रक, रिअल-टाइम हजेरी चेक-इन/आउट आणि क्लिनिकल हँडओव्हर',
    recordAttendance: 'हजेरी नोंदवा (Record Attendance)',
    scheduledShifts: 'नियोजित शिफ्ट्स',
    scheduledShiftsHint: 'ड्युटी रोटेशन्स नियोजित',
    daysPresent: 'उपस्थित दिवस',
    daysPresentHint: 'या महिन्याची एकूण हजेरी',
    handoverNotes: 'हँडओव्हर नोट्स',
    handoverNotesHint: 'शिफ्ट हँडऑफ नोंदी',
    currentStatus: 'वर्तमान स्थिती',
    currentStatusHint: 'थेट ड्युटी स्थिती',
    activeAssignment: 'सक्रिय असाइनमेंट',
    todaysAttendance: 'आजची हजेरी',
    checkInDuty: 'हजेरी नोंदवा (चेक इन)',
    checkOutDuty: 'हजेरी नोंदवा (चेक आउट)',
    checkInAgain: 'पुन्हा चेक इन करा',
    attendanceLogTitle: 'हजेरी लॉग आणि चेक-इन इतिहास',
    thDate: 'तारीख',
    thCheckIn: 'चेक इन वेळ',
    thCheckOut: 'चेक आउट वेळ',
    thShift: 'शिफ्ट',
    thWard: 'वॉर्ड / विभाग',
    thStatus: 'स्थिती',
    thNotes: 'नोंदी',
    thSource: 'स्रोत',
    saveHandoverNote: 'हँडओव्हर नोंद जतन करा व पाठवा',
    supervisorNote: 'पर्यवेक्षक नोंद',
    activeShiftSynced: 'सक्रिय शिफ्ट सिंक झाली',
  },
  lab: {
    pageTitle: 'लॅब आणि तपासणी अहवाल',
    pageSubtitle: 'प्रयोगशाळा चाचणी विनंत्या, बेडसाइड नमुने संकलन आणि निदान अहवाल ट्रॅक करा',
    collectSample: 'नमुना संकलित करा',
    refreshLabData: 'लॅब डेटा रिफ्रेश करा',
    pendingCollection: 'नमुने संकलन बाकी',
    pendingCollectionHint: 'बेडसाइड नमुने आवश्यक',
    samplesCollected: 'संकलित नमुने',
    samplesCollectedHint: 'लॅबकडे पाठवले',
    statEmergency: 'तातडीचे / आणीबाणी',
    statEmergencyHint: 'गंभीर प्राधान्य चाचण्या',
    totalReports: 'एकूण लॅब अहवाल',
    totalReportsHint: 'सर्व तयार केलेले अहवाल',
    completedApproved: 'पूर्ण आणि मंजूर',
    completedApprovedHint: 'पडताळलेले निकाल',
    pendingVerification: 'पडताळणी प्रलंबित',
    pendingVerificationHint: 'पॅथॉलॉजिस्ट स्वाक्षरी प्रतीक्षेत',
    criticalAbnormal: 'गंभीर / असामान्य',
    criticalAbnormalHint: 'गंभीर वैद्यकीय धोक्याचे मूल्य',
    tabRequests: 'चाचणी विनंत्या',
    tabReports: 'लॅब अहवाल',
    thOrderId: 'ऑर्डर आयडी',
    thPatient: 'रुग्ण तपशील',
    thTest: 'चाचणी आणि सूचना',
    thSpecimen: 'नमुना',
    thPriority: 'प्राधान्यता',
    thStatus: 'स्थिती',
    thActions: 'कृती',
    thReportNumber: 'अहवाल #',
    thOrderedBy: 'तपासणी आणि डॉक्टर',
    thResult: 'निकाल / निष्कर्ष',
    thDate: 'दिनांक',
    btnViewDetails: 'तपशील पहा',
  },
  communication: {
    pageTitle: 'परिचारिका क्लिनिकल संवाद',
    pageSubtitle: 'रिअल-टाइम क्लिनिकल संदेश, डॉक्टरांचे प्रश्न आणि विभाग अद्यतने',
    sendMessage: 'संदेश पाठवा',
    patientUpdates: 'रुग्ण अपडेट नोंदवा',
    physicianComm: 'वैद्यकीय डॉक्टर संवाद (Physician Communication)',
    sendMsgPlaceholder: 'वैद्यकीय पथकाला संदेश पाठवा...',
    btnSend: 'पाठवा',
    recordClinicalUpdate: 'रुग्ण क्लिनिकल अद्यतन नोंदवा',
    selectPatient: 'रुग्ण निवडा',
    severity: 'तीव्रता (Severity)',
    updatePlaceholder: 'डॉक्टरांसाठी रुग्णाची सद्यस्थिती...',
    btnSendUpdate: 'अद्यतन सर्व्हरवर पाठवा',
    btnTriggerCodeBlue: 'आणीबाणी कोड ब्लू अलर्ट जारी करा',
    channelPhysicians: 'वैद्यकीय डॉक्टर पथक',
    channelStaff: 'ड्युटी नर्सिंग कर्मचारी',
    channelEmergency: 'आणीबाणी आणि आयसीयू विभाग',
  },
};
