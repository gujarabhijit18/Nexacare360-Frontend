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
    refreshSuccess: string;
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
    close: string;
    allStatus: string;
    reset: string;
    resetFilters: string;
    clearFilters: string;
    retry: string;
    filter: string;
    today: string;
    allDates: string;
    allGenders: string;
    male: string;
    female: string;
    other: string;
    allBloodGroups: string;
    allPriorities: string;
    high: string;
    medium: string;
    low: string;
    pending: string;
    completed: string;
    active: string;
    normal: string;
    warning: string;
    critical: string;
    urgent: string;
    inProgress: string;
    accepted: string;
    rejected: string;
    approved: string;
    deleted: string;
    absent: string;
    scheduled: string;
    present: string;
    late: string;
    earlyDeparture: string;
    saveChanges: string;
    now: string;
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
    criticalAlerts: string;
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
    refreshDashboard: string;
    synced: string;
    tablesSectionTitle: string;
    tablesBadge: string;
    tablesSubtitle: string;
    assignedPatientsStatus: string;
    active: string;
    assignedPatientsSubtitle: string;
    searchPatientPlaceholder: string;
    btnPatients: string;
    thPatientAndCode: string;
    thRoomAndBed: string;
    thAttendingDoctor: string;
    thTriage: string;
    thAssignmentStatus: string;
    thNotes: string;
    noMatchingPatients: string;
    noAssignedPatients: string;
    monitorTelemetry: string;
    clickPatientFocus: string;
    selected: string;
    upcomingMedsTitle: string;
    due: string;
    upcomingMedsSubtitle: string;
    searchMedsSmallPlaceholder: string;
    btnSchedule: string;
    thMedicationAndDose: string;
    thPatientAndBed: string;
    thScheduledTime: string;
    thAction: string;
    noMatchingMeds: string;
    noUpcomingMeds: string;
    btnAdminister: string;
    verifyDoseHint: string;
    nextDue: string;
    recentActivityTitle: string;
    liveAudit: string;
    recentActivitySubtitle: string;
    searchLogsPlaceholder: string;
    btnAuditStream: string;
    thEventAction: string;
    thResource: string;
    thDetails: string;
    noMatchingLogs: string;
    noStationActivity: string;
    continuousSync: string;
    logSynced: string;
    shiftHandoffTitle: string;
    activeOnDuty: string;
    shiftHandoffSubtitle: string;
    btnShiftSchedule: string;
    dutyNurse: string;
    shift: string;
    thBedCategoryWard: string;
    thCensus: string;
    thOccupancyRate: string;
    occupiedInpatientBeds: string;
    occupiedBedsSubtitle: string;
    activeCare: string;
    availableBedsSanitized: string;
    availableBedsSubtitle: string;
    ready: string;
    criticalIcuBeds: string;
    criticalIcuBedsSubtitle: string;
    priorityTriage: string;
    observationRecoveryBeds: string;
    observationRecoverySubtitle: string;
    monitored: string;
    capacity: string;
    beds: string;
    availableForAdmission: string;
    liveTelemetryTitle: string;
    liveTelemetrySubtitle: string;
    monitoring: string;
    btnRecordFullVitals: string;
    aiAlertCenterTitle: string;
    aiAlertCenterSubtitle: string;
    aiTriageEngine: string;
    trendingUp: string;
    attentionNeeded: string;
    aiAnalyzedSubtitle: string;
    btnViewAllAlerts: string;
    quickNavTitle: string;
    quickNavSubtitle: string;
    openPage: string;
    terminalId: string;
    activeSession: string;
    viewAll: string;
    viewPatients: string;
    viewMedications: string;
    viewActivities: string;
    viewCensus: string;
    selectPatientFirstRequired: string;
    selectPatientFirst: string;
    loadingAppointments: string;
    noCompletedAppointments: string;
    confirmBroadcastCodeBlue: string;
    broadcastingCodeBlue: string;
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
    tabInactivePrescriptions: string;
    searchPlaceholder: string;
    filterAll: string;
    filterDue: string;
    filterGiven: string;
    filterMissed: string;
    thLogId: string;
    thMedicationId: string;
    thPatient: string;
    thMedicineDosage: string;
    thFrequency: string;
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
    tabLogHistory: string;
    allDoctors: string;
    statusUpcoming: string;
    statusDue: string;
    statusGiven: string;
    statusMissedDelayed: string;
    btnGive: string;
    btnMiss: string;
    btnLog: string;
    btnLogDose: string;
    btnSaveLog: string;
    btnDownloadPrescription: string;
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
    thClinicalNotes: string;
    thActions: string;
    btnUpdate: string;
    btnDelete: string;
    btnView: string;
    statusNormal: string;
    statusCriticalWatchlist: string;
    statusPending: string;
    statusAbnormal: string;
    btnUpdatePatientVitals: string;
    btnUpdateVitalRecord: string;
    btnRecordVitals: string;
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
    tabDailyTasks: string;
    tabTasksHistory: string;
    btnAdvanceFilter: string;
    advanceTaskFilters: string;
    btnResetDefaults: string;
    dateFilter: string;
    priorityLabel: string;
    sortByLabel: string;
    sortPriorityDesc: string;
    sortPriorityAsc: string;
    sortDueDateDesc: string;
    sortDueDateAsc: string;
    sortCreatedDesc: string;
    sortCreatedAsc: string;
    sortStatusDesc: string;
    sortStatusAsc: string;
    filterTypeLabel: string;
    typeDressing: string;
    typeLabSample: string;
    typeVitalsCheck: string;
    typeMedication: string;
    typeMonitorPatient: string;
    typeMonitorIv: string;
    btnComplete: string;
    statusDelayed: string;
  };

  // Shifts Page
  shifts: {
    pageTitle: string;
    pageSubtitle: string;
    recordAttendance: string;
    scheduledShifts: string;
    scheduledShiftsHint: string;
    scheduleShift: string;
    scheduleNurseShift: string;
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
    weeklyStaffSchedule: string;
    activeSlots: string;
    weeklyScheduleSubtitle: string;
    activeShiftLabel: string;
    offDutyRest: string;
    assignedStaffProfile: string;
    staffName: string;
    staffIdCode: string;
    nurseIdCode: string;
    departmentUnit: string;
    roleLabel: string;
    assignedShiftLabel: string;
    shiftTimingLabel: string;
    checkedInTime: string;
    checkedOutTime: string;
    totalWorkHours: string;
    earlyLogin: string;
    lateLogin: string;
    onTimeLogin: string;
    earlyLogout: string;
    onTimeLogout: string;
    activeSession: string;
    liveBadge: string;
    btnCheckIn: string;
    btnCheckOut: string;
    tabScheduledShifts: string;
    tabAttendanceLog: string;
    tabHandoverNotes: string;
    btnScheduleShift: string;
    btnAddHandoverNote: string;
    btnCheckInStart: string;
    btnCheckOutEnd: string;
    allShifts: string;
    selectShift: string;
    selectRelievingNurse: string;
    selectPatient: string;
    selectIncomingNurse: string;
    searchShiftsPlaceholder: string;
    searchAttendancePlaceholder: string;
    noAttendanceRecords: string;
    days: {
      Mon: string;
      Tue: string;
      Wed: string;
      Thu: string;
      Fri: string;
      Sat: string;
      Sun: string;
    };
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
    priorityLabel: string;
    statusLabel: string;
    allStatuses: string;
    priorityStat: string;
    statusPendingOrdered: string;
    statusCollected: string;
    statusInTransit: string;
    statusInProgress: string;
    btnTrack: string;
    btnTrackSample: string;
    btnReport: string;
    btnDispatchToLab: string;
    btnPrintSpecimen: string;
    btnConfirmRegisterSample: string;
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
    tabPatientUpdates: string;
    tabEmergencyAlerts: string;
    activePatient: string;
    physicianCommSubtitlePrefix: string;
    updatesTableTitle: string;
    clinicalStatusUpdatesFor: string;
    btnRecordPatientUpdate: string;
    btnFetchUpdates: string;
    allSeverities: string;
    severityNormal: string;
    severityWarning: string;
    severityCritical: string;
    searchUpdatesPlaceholder: string;
    noUpdatesTitle: string;
    noUpdatesDescPrefix: string;
    btnRecordClinicalUpdate: string;
    thUpdateId: string;
    thPatient: string;
    thUpdateType: string;
    thSeverity: string;
    thMessage: string;
    thRecordedBy: string;
    thCreatedAt: string;
    thAction: string;
    alertsTableTitle: string;
    btnEmergencyAlert: string;
    btnRefetchAlerts: string;
    allPatients: string;
    selectedPatient: string;
    statusAcknowledged: string;
    severityNormalRoutine: string;
    severityWarningElevated: string;
    severityCriticalUrgent: string;
    typeStatusUpdate: string;
    typeClinicalObservation: string;
    typeDoctorCommunication: string;
    typeMedicationNote: string;
    typePostOpCheck: string;
    selectAppt: string;
    btnBroadcastAlert: string;
    btnBroadcastAlertTo: string;
    btnDeleteAlert: string;
    btnCodeBlueQuick: string;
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
    refreshSuccess: 'Dashboard data refreshed successfully',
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
    close: 'Close',
    allStatus: 'All Status',
    reset: 'Reset',
    resetFilters: 'Reset Filters',
    clearFilters: 'Clear Filters',
    retry: 'Retry',
    filter: 'Filter:',
    today: 'Today',
    allDates: 'All Dates',
    allGenders: 'All Genders',
    male: 'Male',
    female: 'Female',
    other: 'Other',
    allBloodGroups: 'All Blood Groups',
    allPriorities: 'All Priorities',
    high: 'High',
    medium: 'Medium',
    low: 'Low',
    pending: 'Pending',
    completed: 'Completed',
    active: 'Active',
    normal: 'Normal',
    warning: 'Warning',
    critical: 'Critical',
    urgent: 'Urgent',
    inProgress: 'In Progress',
    accepted: 'Accepted',
    rejected: 'Rejected',
    approved: 'Approved',
    deleted: 'Deleted',
    absent: 'Absent',
    scheduled: 'Scheduled',
    present: 'Present',
    late: 'Late',
    earlyDeparture: 'Early Departure',
    saveChanges: 'Save Changes',
    now: 'Now',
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
    doctorTasks: 'Assigned Tasks',
    criticalAlerts: 'Critical Alerts',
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
    refreshDashboard: 'Refresh Dashboard',
    synced: 'Synced',
    tablesSectionTitle: 'Clinical Inpatient Station Tables',
    tablesBadge: '4 Live Tables Inline',
    tablesSubtitle: 'Assigned inpatients, scheduled medications, real-time audit log, and station bed census',
    assignedPatientsStatus: 'Assigned Patients Status',
    active: 'Active',
    assignedPatientsSubtitle: 'Current inpatients under your care',
    searchPatientPlaceholder: 'Search patient...',
    btnPatients: 'Patients',
    thPatientAndCode: 'Patient & Code',
    thRoomAndBed: 'Room / Bed',
    thAttendingDoctor: 'Attending Doctor',
    thTriage: 'Patient Status',
    thAssignmentStatus: 'Assignment Status',
    thNotes: 'Notes',
    noMatchingPatients: 'No matching patients found.',
    noAssignedPatients: 'No assigned patients recorded.',
    monitorTelemetry: 'Monitor Vitals Telemetry',
    clickPatientFocus: 'Click patient to focus vitals',
    selected: 'Selected:',
    upcomingMedsTitle: 'Upcoming Medications',
    due: 'Due',
    upcomingMedsSubtitle: 'Scheduled inpatient doses for this shift',
    searchMedsSmallPlaceholder: 'Search meds...',
    btnSchedule: 'Schedule',
    thMedicationAndDose: 'Medication & Dose',
    thPatientAndBed: 'Patient & Bed',
    thScheduledTime: 'Scheduled Time',
    thAction: 'Action',
    noMatchingMeds: 'No matching medications found.',
    noUpcomingMeds: 'No upcoming medication doses due.',
    btnAdminister: 'Administer',
    verifyDoseHint: 'Verify dose & wristband before dispensing',
    nextDue: 'Next Due:',
    recentActivityTitle: 'Recent Station Activity',
    liveAudit: 'Live Audit',
    recentActivitySubtitle: 'Real-time clinical actions audit log',
    searchLogsPlaceholder: 'Search logs...',
    btnAuditStream: 'Audit Stream',
    thEventAction: 'Event / Action',
    thResource: 'Resource',
    thDetails: 'Details',
    noMatchingLogs: 'No matching logs found.',
    noStationActivity: 'No station activity recorded.',
    continuousSync: 'Continuous background synchronization',
    logSynced: 'Log synced',
    shiftHandoffTitle: 'Shift Handoff & Bed Census',
    activeOnDuty: 'Active On Duty',
    shiftHandoffSubtitle: 'Roster details and bed census',
    btnShiftSchedule: 'Shift Schedule',
    dutyNurse: 'Duty Nurse:',
    shift: 'Shift:',
    thBedCategoryWard: 'Bed Category & Ward',
    thCensus: 'Census',
    thOccupancyRate: 'Occupancy Rate',
    occupiedInpatientBeds: 'Occupied Inpatient Beds',
    occupiedBedsSubtitle: 'General ward and private care',
    activeCare: 'Active Care',
    availableBedsSanitized: 'Available Beds (Sanitized)',
    availableBedsSubtitle: 'Ready for incoming patient admission',
    ready: 'Ready',
    criticalIcuBeds: 'Critical / ICU Ward Beds',
    criticalIcuBedsSubtitle: 'High-dependency intensive telemetry',
    priorityTriage: 'Priority Triage',
    observationRecoveryBeds: 'Observation & Post-Op Recovery',
    observationRecoverySubtitle: 'Post-surgical recovery monitoring',
    monitored: 'Monitored',
    capacity: 'Capacity:',
    beds: 'Beds',
    availableForAdmission: 'Available For Admission',
    liveTelemetryTitle: 'Live Patient Vitals Telemetry',
    liveTelemetrySubtitle: 'Real-time ICU & inpatient telemetry streams',
    monitoring: 'Monitoring:',
    btnRecordFullVitals: 'Record Full Vitals',
    aiAlertCenterTitle: 'AI Clinical Alert Center & Insights',
    aiAlertCenterSubtitle: 'Predictive warnings and real-time clinical anomaly flags',
    aiTriageEngine: 'AI Triage Engine',
    trendingUp: 'Trending up',
    attentionNeeded: 'Attention needed',
    aiAnalyzedSubtitle: 'Continuously analyzed against patient telemetry',
    btnViewAllAlerts: 'View All Alerts',
    quickNavTitle: 'Nurse Station Quick Navigation',
    quickNavSubtitle: 'Direct shortcuts to primary inpatient workflows',
    openPage: 'Open page',
    terminalId: 'Nurse Station Terminal: #NS-04',
    activeSession: 'Active Session',
    viewAll: 'All',
    viewPatients: 'Patients',
    viewMedications: 'Meds',
    viewActivities: 'Activity',
    viewCensus: 'Census',
    selectPatientFirstRequired: '-- Select Patient First (Required) --',
    selectPatientFirst: '-- Select Patient First --',
    loadingAppointments: 'Loading appointments...',
    noCompletedAppointments: '-- No completed appointments found for this patient --',
    confirmBroadcastCodeBlue: 'Confirm & Broadcast Code Blue',
    broadcastingCodeBlue: 'Broadcasting Code Blue...',
  },
  medications: {
    pageTitle: 'Medication Management Station',
    pageSubtitle: 'View prescribed medicines, active schedules, administer doses through the table, and track logs',
    recordNewPrescription: 'Record New Prescription',
    totalPrescriptions: 'TOTAL PRESCRIPTIONS',
    totalPrescriptionsHint: 'Prescription records',
    givenToday: 'GIVEN TODAY',
    givenTodayHint: 'Doses administered today',
    pendingDue: 'PENDING / DUE DOSES',
    pendingDueHint: 'Awaiting nurse action',
    missedDoses: 'MISSED DOSES',
    missedDosesHint: 'Missed/delayed doses',
    tabSchedule: 'Active Medication Schedule',
    tabPrescriptions: 'Prescription',
    tabInactivePrescriptions: 'Inactive Prescriptions',
    searchPlaceholder: 'Search patient, medicine, IDs...',
    filterAll: 'All',
    filterDue: 'Due',
    filterGiven: 'Given',
    filterMissed: 'Missed',
    thLogId: 'LOG ID',
    thMedicationId: 'MEDICATION ID',
    thPatient: 'PATIENT',
    thMedicineDosage: 'MEDICINE & DOSE',
    thFrequency: 'FREQUENCY',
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
    tabLogHistory: 'Medication Log History',
    allDoctors: 'All Doctors',
    statusUpcoming: 'Upcoming',
    statusDue: 'Due',
    statusGiven: 'Given (Administered)',
    statusMissedDelayed: 'Missed / Delayed',
    btnGive: 'Give',
    btnMiss: 'Miss',
    btnLog: 'Record Log',
    btnLogDose: 'Log Dose',
    btnSaveLog: 'Save Administration Log',
    btnDownloadPrescription: 'Download Prescription',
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
    thBed: 'Bed',
    thTemperature: 'Temp',
    thBp: 'BP',
    thPulse: 'Pulse',
    thSpo2: 'SpO2',
    thRecordedAt: 'Recorded At',
    thStatus: 'Status',
    thAdmissionStatus: 'Adm. Status',
    thLatestVitals: 'Latest Vitals',
    thOptionRecord: 'Actions',
    thDutyNurse: 'Duty Nurse',
    thClinicalNotes: 'Clinical Notes',
    thActions: 'Actions',
    btnUpdate: 'Update',
    btnDelete: 'Delete',
    btnView: 'View',
    statusNormal: 'Normal',
    statusCriticalWatchlist: 'Critical Watchlist',
    statusPending: 'Pending',
    statusAbnormal: 'Abnormal',
    btnUpdatePatientVitals: 'Update Patient Vitals',
    btnUpdateVitalRecord: 'Update Vital Record',
    btnRecordVitals: 'Record Vitals',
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
    tabDailyTasks: 'Daily Tasks',
    tabTasksHistory: 'Tasks History',
    btnAdvanceFilter: 'Advance Filter',
    advanceTaskFilters: 'Advance Task Filters',
    btnResetDefaults: 'Reset Defaults',
    dateFilter: 'Date Filter',
    priorityLabel: 'Priority',
    sortByLabel: 'Sort By',
    sortPriorityDesc: 'Priority (Desc)',
    sortPriorityAsc: 'Priority (Asc)',
    sortDueDateDesc: 'Scheduled Date (Desc)',
    sortDueDateAsc: 'Scheduled Date (Asc)',
    sortCreatedDesc: 'Created Time (Desc)',
    sortCreatedAsc: 'Created Time (Asc)',
    sortStatusDesc: 'Status (Desc)',
    sortStatusAsc: 'Status (Asc)',
    filterTypeLabel: 'Filter Type:',
    typeDressing: 'Dressing',
    typeLabSample: 'Lab Sample Collection',
    typeVitalsCheck: 'Vitals Check',
    typeMedication: 'Medication',
    typeMonitorPatient: 'Monitor Patient',
    typeMonitorIv: 'Monitor IV',
    btnComplete: 'Complete',
    statusDelayed: 'Delayed',
  },
  shifts: {
    pageTitle: 'Nurse Shift Management',
    pageSubtitle: 'Live shift scheduling, real-time attendance check-in/out, and clinical handover coordination',
    recordAttendance: 'Record Attendance',
    scheduledShifts: 'Scheduled Shifts',
    scheduledShiftsHint: 'Duty rotations scheduled',
    scheduleShift: 'Schedule Shift',
    scheduleNurseShift: 'Schedule Nurse Shift',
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
    weeklyStaffSchedule: 'Weekly Staff Schedule',
    activeSlots: 'active slots',
    weeklyScheduleSubtitle: 'Weekly duty schedule and ward roster for your nursing profile',
    activeShiftLabel: 'Active Shift:',
    offDutyRest: 'Off Duty / Rest',
    assignedStaffProfile: 'Assigned Staff Details & Duty Profile',
    staffName: 'Staff Name',
    staffIdCode: 'Staff ID / Code',
    nurseIdCode: 'Nurse ID / Code',
    departmentUnit: 'Department / Unit',
    roleLabel: 'Role',
    assignedShiftLabel: 'Assigned Shift',
    shiftTimingLabel: 'Shift Timing',
    checkedInTime: 'Checked-In Time',
    checkedOutTime: 'Checked-Out Time',
    totalWorkHours: 'Total Work Hours',
    earlyLogin: 'Early Login',
    lateLogin: 'Late Login',
    onTimeLogin: 'On-Time Login',
    earlyLogout: 'Early Logout',
    onTimeLogout: 'On-Time Logout',
    activeSession: 'Active Session',
    liveBadge: 'Live',
    btnCheckIn: 'Check In',
    btnCheckOut: 'Check Out',
    tabScheduledShifts: 'Scheduled Shifts',
    tabAttendanceLog: 'Attendance Log & Check-In History',
    tabHandoverNotes: 'Handover Notes',
    btnScheduleShift: 'Schedule Shift',
    btnAddHandoverNote: 'Add Handover Note',
    btnCheckInStart: 'Check In (Start Duty)',
    btnCheckOutEnd: 'Check Out (End Duty)',
    allShifts: 'All Shifts',
    selectShift: 'Select shift...',
    selectRelievingNurse: 'Select relieving nurse (optional)...',
    selectPatient: 'Select patient...',
    selectIncomingNurse: 'Select incoming nurse...',
    searchShiftsPlaceholder: 'Search shifts, ward...',
    searchAttendancePlaceholder: 'Search date, remarks, status...',
    noAttendanceRecords: 'No attendance records found.',
    days: {
      Mon: 'Monday',
      Tue: 'Tuesday',
      Wed: 'Wednesday',
      Thu: 'Thursday',
      Fri: 'Friday',
      Sat: 'Saturday',
      Sun: 'Sunday',
    },
  },
  lab: {
    pageTitle: 'Lab & Diagnostic Reports',
    pageSubtitle: 'View and track laboratory test requests, bedside specimen collections, and diagnostic reports',
    collectSample: 'Collect Sample',
    refreshLabData: 'Refresh',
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
    priorityLabel: 'Priority',
    statusLabel: 'Status',
    allStatuses: 'All Statuses',
    priorityStat: 'STAT / Critical',
    statusPendingOrdered: 'Pending / Ordered',
    statusCollected: 'Collected',
    statusInTransit: 'In Transit',
    statusInProgress: 'In Progress',
    btnTrack: 'Track',
    btnTrackSample: 'Track Sample',
    btnReport: 'Report',
    btnDispatchToLab: 'Dispatch to Lab',
    btnPrintSpecimen: 'Print Specimen Details',
    btnConfirmRegisterSample: 'Confirm & Register Sample',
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
    btnSendUpdate: 'Post Patient Update',
    btnTriggerCodeBlue: 'Trigger Emergency Code Blue Alert',
    channelPhysicians: 'Physicians Team',
    channelStaff: 'Duty Nursing Staff',
    channelEmergency: 'Emergency & ICU Care',
    tabPatientUpdates: 'Patient Record Updates',
    tabEmergencyAlerts: 'Emergency Alerts',
    activePatient: 'ACTIVE PATIENT',
    physicianCommSubtitlePrefix: 'Transmit non-emergency handoff note or query for',
    updatesTableTitle: 'Patient Record Updates Table',
    clinicalStatusUpdatesFor: 'Clinical status updates for',
    btnRecordPatientUpdate: 'Record Patient Update',
    btnFetchUpdates: 'Fetch Updates',
    allSeverities: 'All Severities',
    severityNormal: 'NORMAL',
    severityWarning: 'WARNING',
    severityCritical: 'CRITICAL',
    searchUpdatesPlaceholder: 'Search by update ID, type, message, or nurse...',
    noUpdatesTitle: 'No Patient Record Updates Found',
    noUpdatesDescPrefix: 'No clinical updates have been logged yet for',
    btnRecordClinicalUpdate: 'Record Patient Clinical Update',
    thUpdateId: 'Update ID',
    thPatient: 'Patient',
    thUpdateType: 'Update Type',
    thSeverity: 'Severity',
    thMessage: 'Clinical Update Message',
    thRecordedBy: 'Recorded By',
    thCreatedAt: 'Created At',
    thAction: 'Action',
    alertsTableTitle: 'Emergency Alerts Log Table',
    btnEmergencyAlert: 'Emergency Alert',
    btnRefetchAlerts: 'Refetch',
    allPatients: 'All Patients',
    selectedPatient: 'Selected Patient',
    statusAcknowledged: 'Acknowledged',
    severityNormalRoutine: 'Normal / Routine',
    severityWarningElevated: 'Warning / Elevated',
    severityCriticalUrgent: 'Critical / Urgent',
    typeStatusUpdate: 'Status Update',
    typeClinicalObservation: 'Clinical Observation',
    typeDoctorCommunication: 'Doctor Communication',
    typeMedicationNote: 'Medication Note',
    typePostOpCheck: 'Post-Op Check',
    selectAppt: 'Select Appt',
    btnBroadcastAlert: 'Broadcast Alert',
    btnBroadcastAlertTo: 'Broadcast Alert to',
    btnDeleteAlert: 'Delete Alert',
    btnCodeBlueQuick: 'Code Blue Quick',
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
    refreshSuccess: 'डैशबोर्ड डेटा सफलतापूर्वक रीफ़्रेश हुआ',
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
    close: 'बंद करें',
    allStatus: 'सभी स्थितियाँ',
    reset: 'रीसेट',
    resetFilters: 'फ़िल्टर रीसेट करें',
    clearFilters: 'फ़िल्टर साफ़ करें',
    retry: 'पुनः प्रयास करें',
    filter: 'फ़िल्टर:',
    today: 'आज',
    allDates: 'सभी तिथियाँ',
    allGenders: 'सभी लिंग',
    male: 'पुरुष',
    female: 'महिला',
    other: 'अन्य',
    allBloodGroups: 'सभी ब्लड ग्रुप',
    allPriorities: 'सभी प्राथमिकताएँ',
    high: 'उच्च (High)',
    medium: 'मध्यम (Medium)',
    low: 'कम (Low)',
    pending: 'लंबित',
    completed: 'पूर्ण',
    active: 'सक्रिय',
    normal: 'सामान्य',
    warning: 'चेतावनी',
    critical: 'गंभीर',
    urgent: 'अत्यावश्यक',
    inProgress: 'प्रगति पर',
    accepted: 'स्वीकृत',
    rejected: 'अस्वीकृत',
    approved: 'स्वीकृत (Approved)',
    deleted: 'हटाया गया',
    absent: 'अनुपस्थित',
    scheduled: 'निर्धारित',
    present: 'उपस्थित',
    late: 'विलंब से',
    earlyDeparture: 'जल्दी प्रस्थान',
    saveChanges: 'परिवर्तन सहेजें',
    now: 'अभी',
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
    doctorTasks: 'सौंपे गए कार्य',
    criticalAlerts: 'गंभीर अलर्ट्स',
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
    refreshDashboard: 'डैशबोर्ड रिफ्रेश करें',
    synced: 'सिंक हुआ',
    tablesSectionTitle: 'क्लिनिकल इनपेशेंट स्टेशन तालिकाएं',
    tablesBadge: '4 लाइव तालिकाएं',
    tablesSubtitle: 'सौंपे गए इनपेशेंट, निर्धारित दवाएं, रीयल-टाइम ऑडिट लॉग और स्टेशन बेड विवरण',
    assignedPatientsStatus: 'सौंपे गए रोगियों की स्थिति',
    active: 'सक्रिय',
    assignedPatientsSubtitle: 'आपकी देखरेख में वर्तमान इनपेशेंट',
    searchPatientPlaceholder: 'रोगी खोजें...',
    btnPatients: 'रोगी सूची',
    thPatientAndCode: 'रोगी और कोड',
    thRoomAndBed: 'कमरा / बेड',
    thAttendingDoctor: 'उपस्थित डॉक्टर',
    thTriage: 'रोगी की स्थिति',
    thAssignmentStatus: 'नियुक्ति स्थिति',
    thNotes: 'नोट्स',
    noMatchingPatients: 'कोई मेल खाने वाला रोगी नहीं मिला।',
    noAssignedPatients: 'कोई सौंपा गया रोगी दर्ज नहीं है।',
    monitorTelemetry: 'वाइटल्स टेलीमेट्री मॉनिटर करें',
    clickPatientFocus: 'वाइटल्स देखने के लिए रोगी पर क्लिक करें',
    selected: 'चयनित:',
    upcomingMedsTitle: 'आगामी दवाएं',
    due: 'देय',
    upcomingMedsSubtitle: 'इस शिफ्ट के लिए निर्धारित इनपेशेंट खुराक',
    searchMedsSmallPlaceholder: 'दवाएं खोजें...',
    btnSchedule: 'शेड्यूल',
    thMedicationAndDose: 'दवा एवं खुराक',
    thPatientAndBed: 'रोगी एवं बेड',
    thScheduledTime: 'निर्धारित समय',
    thAction: 'कार्रवाई',
    noMatchingMeds: 'कोई मेल खाने वाली दवा नहीं मिली।',
    noUpcomingMeds: 'कोई आगामी दवा खुराक देय नहीं है।',
    btnAdminister: 'खुराक दें',
    verifyDoseHint: 'दवा देने से पहले खुराक और रिस्टबैंड सत्यापित करें',
    nextDue: 'अगली देय:',
    recentActivityTitle: 'स्टेशन की हाल की गतिविधियां',
    liveAudit: 'लाइव ऑडिट',
    recentActivitySubtitle: 'रीयल-टाइम क्लिनिकल कार्रवाई ऑडिट लॉग',
    searchLogsPlaceholder: 'लॉग खोजें...',
    btnAuditStream: 'ऑडिट स्ट्रीम',
    thEventAction: 'इवेंट / कार्रवाई',
    thResource: 'संसाधन',
    thDetails: 'विवरण',
    noMatchingLogs: 'कोई मेल खाने वाला लॉग नहीं मिला।',
    noStationActivity: 'कोई स्टेशन गतिविधि दर्ज नहीं है।',
    continuousSync: 'निरंतर बैकग्राउंड सिंक्रोनाइज़ेशन',
    logSynced: 'लॉग सिंक हुआ',
    shiftHandoffTitle: 'शिफ्ट हैंडऑफ एवं बेड सेंसस',
    activeOnDuty: 'ड्यूटी पर सक्रिय',
    shiftHandoffSubtitle: 'रोस्टर विवरण एवं बेड उपलब्धता',
    btnShiftSchedule: 'शिफ्ट शेड्यूल',
    dutyNurse: 'ड्यूटी नर्स:',
    shift: 'शिफ्ट:',
    thBedCategoryWard: 'बेड श्रेणी एवं वार्ड',
    thCensus: 'गणना',
    thOccupancyRate: 'अधिभोग दर',
    occupiedInpatientBeds: 'भरे हुए इनपेशेंट बेड',
    occupiedBedsSubtitle: 'जनरल वार्ड और प्राइवेट केयर',
    activeCare: 'सक्रिय देखभाल',
    availableBedsSanitized: 'उपलब्ध बेड (सैनिटाइज्ड)',
    availableBedsSubtitle: 'आने वाले मरीजों के दाखिले के लिए तैयार',
    ready: 'तैयार',
    criticalIcuBeds: 'गंभीर / आईसीयू वार्ड बेड',
    criticalIcuBedsSubtitle: 'उच्च निर्भरता गहन टेलीमेट्री',
    priorityTriage: 'प्राथमिकता ट्राएज',
    observationRecoveryBeds: 'निगरानी एवं पोस्ट-ऑप रिकवरी',
    observationRecoverySubtitle: 'सर्जरी के बाद रिकवरी निगरानी',
    monitored: 'निगरानी में',
    capacity: 'क्षमता:',
    beds: 'बेड',
    availableForAdmission: 'दाखिले के लिए उपलब्ध',
    liveTelemetryTitle: 'लाइव रोगी वाइटल्स टेलीमेट्री',
    liveTelemetrySubtitle: 'रीयल-टाइम आईसीयू एवं इनपेशेंट टेलीमेट्री स्ट्रीम',
    monitoring: 'निगरानी:',
    btnRecordFullVitals: 'पूर्ण वाइटल्स दर्ज करें',
    aiAlertCenterTitle: 'एआई क्लिनिकल अलर्ट सेंटर एवं इनसाइट्स',
    aiAlertCenterSubtitle: 'पूर्वानुमानित चेतावनियां और रीयल-टाइम क्लिनिकल विसंगति अलर्ट',
    aiTriageEngine: 'एआई ट्राएज इंजन',
    trendingUp: 'सुधार हो रहा है',
    attentionNeeded: 'ध्यान देने योग्य',
    aiAnalyzedSubtitle: 'रोगी टेलीमेट्री के आधार पर लगातार विश्लेषण',
    btnViewAllAlerts: 'सभी अलर्ट देखें',
    quickNavTitle: 'नर्स स्टेशन त्वरित नेविगेशन',
    quickNavSubtitle: 'प्राथमिक इनपेशेंट कार्यप्रवाह के लिए सीधे शॉर्टकट',
    openPage: 'पेज खोलें',
    terminalId: 'नर्स स्टेशन टर्मिनल: #NS-04',
    activeSession: 'सक्रिय सत्र',
    viewAll: 'सभी',
    viewPatients: 'रोगी',
    viewMedications: 'दवाएं',
    viewActivities: 'गतिविधि',
    viewCensus: 'जनगणना',
    selectPatientFirstRequired: '-- पहले रोगी चुनें (अनिवार्य) --',
    selectPatientFirst: '-- पहले रोगी चुनें --',
    loadingAppointments: 'अपॉइंटमेंट लोड हो रहे हैं...',
    noCompletedAppointments: '-- इस रोगी के लिए कोई पूर्ण अपॉइंटमेंट नहीं मिला --',
    confirmBroadcastCodeBlue: 'पुष्टि करें और कोड ब्लू प्रसारित करें',
    broadcastingCodeBlue: 'कोड ब्लू प्रसारित हो रहा है...',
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
    tabPrescriptions: 'प्रिस्क्रिप्शन',
    tabInactivePrescriptions: 'निष्क्रिय प्रिस्क्रिप्शन',
    searchPlaceholder: 'रोगी, दवा, आईडी खोजें...',
    filterAll: 'सभी',
    filterDue: 'देय',
    filterGiven: 'दी गई',
    filterMissed: 'छूटी हुई',
    thLogId: 'लॉग आईडी',
    thMedicationId: 'दवा आईडी',
    thPatient: 'रोगी का नाम',
    thMedicineDosage: 'दवा और खुराक',
    thFrequency: 'आवृत्ति (फ्रीक्वेंसी)',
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
    tabLogHistory: 'दवा लॉग इतिहास',
    allDoctors: 'सभी डॉक्टर',
    statusUpcoming: 'आगामी',
    statusDue: 'देय',
    statusGiven: 'दी गई (प्रशासित)',
    statusMissedDelayed: 'छूट गई / विलंबित',
    btnGive: 'दें',
    btnMiss: 'छूटी',
    btnLog: 'लॉग दर्ज करें',
    btnLogDose: 'खुराक लॉग करें',
    btnSaveLog: 'दवा लॉग सहेजें',
    btnDownloadPrescription: 'नुस्खा डाउनलोड करें',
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
    thBed: 'बेड (Bed)',
    thTemperature: 'तापमान (Temp)',
    thBp: 'रक्तचाप (BP)',
    thPulse: 'पल्स (Pulse)',
    thSpo2: 'SpO2',
    thRecordedAt: 'दर्ज समय',
    thStatus: 'स्थिति',
    thAdmissionStatus: 'भर्ती स्थिति (Adm.)',
    thLatestVitals: 'नवीनतम वाइटल्स',
    thOptionRecord: 'कार्रवाई (Actions)',
    thDutyNurse: 'ड्यूटी नर्स',
    thClinicalNotes: 'क्लिनिकल नोट्स',
    thActions: 'कार्रवाई (Actions)',
    btnUpdate: 'अपडेट करें',
    btnDelete: 'हटाएं',
    btnView: 'देखें',
    statusNormal: 'सामान्य',
    statusCriticalWatchlist: 'गंभीर वॉचलिस्ट',
    statusPending: 'लंबित',
    statusAbnormal: 'असामान्य',
    btnUpdatePatientVitals: 'रोगी वाइटल्स अपडेट करें',
    btnUpdateVitalRecord: 'वाइटल रिकॉर्ड अपडेट करें',
    btnRecordVitals: 'वाइटल्स दर्ज करें',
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
    tabDailyTasks: 'दैनिक कार्य',
    tabTasksHistory: 'कार्य इतिहास',
    btnAdvanceFilter: 'उन्नत फ़िल्टर',
    advanceTaskFilters: 'उन्नत कार्य फ़िल्टर',
    btnResetDefaults: 'डिफ़ॉल्ट रीसेट करें',
    dateFilter: 'तारीख फ़िल्टर',
    priorityLabel: 'प्राथमिकता',
    sortByLabel: 'क्रमबद्ध करें',
    sortPriorityDesc: 'प्राथमिकता (उच्च से कम)',
    sortPriorityAsc: 'प्राथमिकता (कम से उच्च)',
    sortDueDateDesc: 'निर्धारित तिथि (नवीनतम)',
    sortDueDateAsc: 'निर्धारित तिथि (सबसे पुरानी)',
    sortCreatedDesc: 'निर्माण समय (नवीनतम)',
    sortCreatedAsc: 'निर्माण समय (सबसे पुराना)',
    sortStatusDesc: 'स्थिति (Z-A)',
    sortStatusAsc: 'स्थिति (A-Z)',
    filterTypeLabel: 'फ़िल्टर प्रकार:',
    typeDressing: 'ड्रेसिंग',
    typeLabSample: 'लैब नमूना संग्रह',
    typeVitalsCheck: 'वाइटल्स जांच',
    typeMedication: 'दवा',
    typeMonitorPatient: 'रोगी निगरानी',
    typeMonitorIv: 'आईवी (IV) निगरानी',
    btnComplete: 'पूर्ण करें',
    statusDelayed: 'विलंबित',
  },
  shifts: {
    pageTitle: 'नर्स शिफ्ट प्रबंधन (Shift Management)',
    pageSubtitle: 'लाइव शिफ्ट शेड्यूलिंग, वास्तविक समय उपस्थिति चेक-इन/आउट और क्लिनिकल हैंडओवर',
    recordAttendance: 'उपस्थिति दर्ज करें (Record Attendance)',
    scheduledShifts: 'शेड्यूल शिफ्ट',
    scheduledShiftsHint: 'ड्यूटी रोटेशन निर्धारित',
    scheduleShift: 'शिफ्ट शेड्यूल करें (Schedule Shift)',
    scheduleNurseShift: 'नर्स शिफ्ट शेड्यूल करें (Schedule Nurse Shift)',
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
    weeklyStaffSchedule: 'साप्ताहिक स्टाफ शेड्यूल',
    activeSlots: 'सक्रिय स्लॉट',
    weeklyScheduleSubtitle: 'आपकी नर्सिंग प्रोफ़ाइल के लिए साप्ताहिक ड्यूटी शेड्यूल और वार्ड रोस्टर',
    activeShiftLabel: 'सक्रिय शिफ्ट:',
    offDutyRest: 'ऑफ़ ड्यूटी / विश्राम',
    assignedStaffProfile: 'सौंपे गए स्टाफ विवरण एवं ड्यूटी प्रोफ़ाइल',
    staffName: 'स्टाफ का नाम',
    staffIdCode: 'स्टाफ आईडी / कोड',
    nurseIdCode: 'नर्स आईडी / कोड',
    departmentUnit: 'विभाग / यूनिट',
    roleLabel: 'भूमिका',
    assignedShiftLabel: 'निर्धारित शिफ्ट',
    shiftTimingLabel: 'शिफ्ट समय',
    checkedInTime: 'चेक-इन समय',
    checkedOutTime: 'चेक-आउट समय',
    totalWorkHours: 'कुल कार्य घंटे',
    earlyLogin: 'जल्दी लॉगिन',
    lateLogin: 'विलंबित लॉगिन',
    onTimeLogin: 'समय पर लॉगिन',
    earlyLogout: 'जल्दी लॉगआउट',
    onTimeLogout: 'समय पर लॉगआउट',
    activeSession: 'सक्रिय सत्र',
    liveBadge: 'लाइव',
    btnCheckIn: 'चेक इन',
    btnCheckOut: 'चेक आउट',
    tabScheduledShifts: 'निर्धारित शिफ्ट',
    tabAttendanceLog: 'उपस्थिति लॉग एवं चेक-इन इतिहास',
    tabHandoverNotes: 'हैंडओवर नोट्स',
    btnScheduleShift: 'शिफ्ट शेड्यूल करें',
    btnAddHandoverNote: 'हैंडओवर नोट जोड़ें',
    btnCheckInStart: 'चेक इन (ड्यूटी शुरू करें)',
    btnCheckOutEnd: 'चेक आउट (ड्यूटी समाप्त करें)',
    allShifts: 'सभी शिफ्ट',
    selectShift: 'शिफ्ट चुनें...',
    selectRelievingNurse: 'रिलीविंग नर्स चुनें (वैकल्पिक)...',
    selectPatient: 'रोगी चुनें...',
    selectIncomingNurse: 'आने वाली नर्स चुनें...',
    searchShiftsPlaceholder: 'शिफ्ट, वार्ड खोजें...',
    searchAttendancePlaceholder: 'तारीख, टिप्पणी, स्थिति खोजें...',
    noAttendanceRecords: 'कोई उपस्थिति रिकॉर्ड नहीं मिला।',
    days: {
      Mon: 'सोमवार',
      Tue: 'मंगलवार',
      Wed: 'बुधवार',
      Thu: 'गुरुवार',
      Fri: 'शुक्रवार',
      Sat: 'शनिवार',
      Sun: 'रविवार',
    },
  },
  lab: {
    pageTitle: 'लैब और डायग्नोस्टिक रिपोर्ट',
    pageSubtitle: 'प्रयोगशाला परीक्षण अनुरोध, बेडसाइड नमूना संग्रह और डायग्नोस्टिक रिपोर्ट ट्रैक करें',
    collectSample: 'नमूना एकत्र करें',
    refreshLabData: 'रिफ्रेश',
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
    priorityLabel: 'प्राथमिकता',
    statusLabel: 'स्थिति',
    allStatuses: 'सभी स्थितियाँ',
    priorityStat: 'STAT / गंभीर',
    statusPendingOrdered: 'लंबित / ऑर्डर किया गया',
    statusCollected: 'एकत्रित',
    statusInTransit: 'पारगमन में',
    statusInProgress: 'प्रगति पर',
    btnTrack: 'ट्रैक करें',
    btnTrackSample: 'नमूना ट्रैक करें',
    btnReport: 'रिपोर्ट',
    btnDispatchToLab: 'लैब को भेजें',
    btnPrintSpecimen: 'नमूना विवरण प्रिंट करें',
    btnConfirmRegisterSample: 'पुष्टि करें और नमूना दर्ज करें',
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
    btnSendUpdate: 'क्लिनिकल अपडेट दर्ज करें',
    btnTriggerCodeBlue: 'आपातकालीन कोड ब्लू अलर्ट जारी करें',
    channelPhysicians: 'चिकित्सक टीम',
    channelStaff: 'ड्यूटी नर्सिंग स्टाफ',
    channelEmergency: 'आपातकालीन एवं आईसीयू केयर',
    tabPatientUpdates: 'रोगी रिकॉर्ड अपडेट',
    tabEmergencyAlerts: 'आपातकालीन अलर्ट',
    activePatient: 'सक्रिय रोगी',
    physicianCommSubtitlePrefix: 'गैर-आपातकालीन हैंडऑफ़ नोट या प्रश्न भेजें:',
    updatesTableTitle: 'रोगी रिकॉर्ड अपडेट तालिका',
    clinicalStatusUpdatesFor: 'क्लिनिकल स्थिति अपडेट:',
    btnRecordPatientUpdate: 'रोगी अपडेट दर्ज करें',
    btnFetchUpdates: 'अपडेट लाएं',
    allSeverities: 'सभी गंभीरता स्तर',
    severityNormal: 'सामान्य (NORMAL)',
    severityWarning: 'चेतावनी (WARNING)',
    severityCritical: 'गंभीर (CRITICAL)',
    searchUpdatesPlaceholder: 'अपडेट आईडी, प्रकार, संदेश या नर्स द्वारा खोजें...',
    noUpdatesTitle: 'कोई रोगी रिकॉर्ड अपडेट नहीं मिला',
    noUpdatesDescPrefix: 'अभी तक कोई क्लिनिकल अपडेट दर्ज नहीं किया गया है:',
    btnRecordClinicalUpdate: 'रोगी क्लिनिकल अपडेट दर्ज करें',
    thUpdateId: 'अपडेट आईडी',
    thPatient: 'रोगी',
    thUpdateType: 'अपडेट प्रकार',
    thSeverity: 'गंभीरता',
    thMessage: 'क्लिनिकल अपडेट संदेश',
    thRecordedBy: 'द्वारा दर्ज',
    thCreatedAt: 'बनाया गया समय',
    thAction: 'कार्रवाई',
    alertsTableTitle: 'आपातकालीन अलर्ट लॉग तालिका',
    btnEmergencyAlert: 'आपातकालीन अलर्ट',
    btnRefetchAlerts: 'पुनः प्राप्त करें',
    allPatients: 'सभी रोगी',
    selectedPatient: 'चयनित रोगी',
    statusAcknowledged: 'स्वीकृत (Acknowledged)',
    severityNormalRoutine: 'सामान्य / नियमित',
    severityWarningElevated: 'चेतावनी / बढ़ा हुआ',
    severityCriticalUrgent: 'गंभीर / अत्यावश्यक',
    typeStatusUpdate: 'स्थिति अपडेट',
    typeClinicalObservation: 'क्लिनिकल अवलोकन',
    typeDoctorCommunication: 'डॉक्टर संचार',
    typeMedicationNote: 'दवा नोट',
    typePostOpCheck: 'पोस्ट-ऑप जांच',
    selectAppt: 'अपॉइंटमेंट चुनें',
    btnBroadcastAlert: 'अलर्ट प्रसारित करें',
    btnBroadcastAlertTo: 'अलर्ट भेजें:',
    btnDeleteAlert: 'अलर्ट हटाएं',
    btnCodeBlueQuick: 'त्वरित कोड ब्लू',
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
    refreshSuccess: 'डॅशबोर्ड डेटा यशस्वीरित्या रिफ्रेश झाला',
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
    close: 'बंद करा',
    allStatus: 'सर्व स्थिती',
    reset: 'रीसेट',
    resetFilters: 'फिल्टर रीसेट करा',
    clearFilters: 'फिल्टर साफ करा',
    retry: 'पुन्हा प्रयत्न करा',
    filter: 'फिल्टर:',
    today: 'आज',
    allDates: 'सर्व तारखा',
    allGenders: 'सर्व लिंग',
    male: 'पुरुष',
    female: 'महिला',
    other: 'इतर',
    allBloodGroups: 'सर्व रक्तगट',
    allPriorities: 'सर्व प्राधान्ये',
    high: 'उच्च (High)',
    medium: 'मध्यम (Medium)',
    low: 'कमी (Low)',
    pending: 'प्रलंबित',
    completed: 'पूर्ण',
    active: 'सक्रिय',
    normal: 'सामान्य',
    warning: 'इशारा',
    critical: 'गंभीर',
    urgent: 'तातडीचे',
    inProgress: 'प्रगतीपथावर',
    accepted: 'स्वीकृत',
    rejected: 'नाकारले',
    approved: 'मंजूर',
    deleted: 'हटवलेले',
    absent: 'अनुपस्थित',
    scheduled: 'नियोजित',
    present: 'उपस्थित',
    late: 'उशिरा',
    earlyDeparture: 'लवकर प्रस्थान',
    saveChanges: 'बदल जतन करा',
    now: 'आता',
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
    doctorTasks: 'नेमलेली कामे',
    criticalAlerts: 'गंभीर सूचना',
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
    refreshDashboard: 'डॅशबोर्ड रिफ्रेश करा',
    synced: 'सिंक झाले',
    tablesSectionTitle: 'क्लिनिकल इनपेशंट स्टेशन तक्ते',
    tablesBadge: '4 थेट तक्ते',
    tablesSubtitle: 'नेमून दिलेले रुग्ण, ठरवून दिलेली औषधे, रीअल-टाइम ऑडिट लॉग आणि स्टेशन बेड तपशील',
    assignedPatientsStatus: 'नेमून दिलेल्या रुग्णांची स्थिती',
    active: 'सक्रिय',
    assignedPatientsSubtitle: 'तुमच्या देखरेखीखालील सध्याचे दाखल रुग्ण',
    searchPatientPlaceholder: 'रुग्ण शोधा...',
    btnPatients: 'रुग्ण यादी',
    thPatientAndCode: 'रुग्ण आणि कोड',
    thRoomAndBed: 'खोली / बेड',
    thAttendingDoctor: 'उपस्थित डॉक्टर',
    thTriage: 'रुग्णाची स्थिती',
    thAssignmentStatus: 'नेमणूक स्थिती',
    thNotes: 'नोंदी',
    noMatchingPatients: 'कोणताही जुळणारा रुग्ण सापडला नाही.',
    noAssignedPatients: 'कोणताही नेमून दिलेला रुग्ण नोंदवलेला नाही.',
    monitorTelemetry: 'व्हायटल्स टेलिमेट्री मॉनिटर करा',
    clickPatientFocus: 'व्हायटल्स पाहण्यासाठी रुग्णावर क्लिक करा',
    selected: 'निवडलेले:',
    upcomingMedsTitle: 'आगामी औषधे',
    due: 'देय',
    upcomingMedsSubtitle: 'या शिफ्टसाठी नियोजित रुग्णांचे डोस',
    searchMedsSmallPlaceholder: 'औषधे शोधा...',
    btnSchedule: 'वेळापत्रक',
    thMedicationAndDose: 'औषध आणि डोस',
    thPatientAndBed: 'रुग्ण आणि बेड',
    thScheduledTime: 'नियोजित वेळ',
    thAction: 'कृती',
    noMatchingMeds: 'कोणतेही जुळणारे औषध सापडले नाही.',
    noUpcomingMeds: 'कोणताही आगामी औषध डोस देय नाही.',
    btnAdminister: 'डोस द्या',
    verifyDoseHint: 'औषध देण्यापूर्वी डोस आणि रिस्टबँड तपासा',
    nextDue: 'पुढील देय:',
    recentActivityTitle: 'स्टेशनच्या अलीकडील हालचाली',
    liveAudit: 'थेट ऑडिट',
    recentActivitySubtitle: 'रीअल-टाइम क्लिनिकल कृती ऑडिट लॉग',
    searchLogsPlaceholder: 'नोंदी शोधा...',
    btnAuditStream: 'ऑडिट प्रवाह',
    thEventAction: 'इव्हेंट / कृती',
    thResource: 'संसाधन',
    thDetails: 'तपशील',
    noMatchingLogs: 'कोणताही जुळणारा लॉग सापडला नाही.',
    noStationActivity: 'कोणतीही स्टेशन हालचाल नोंदवलेली नाही.',
    continuousSync: 'सतत पार्श्वभूमी सिंक्रोनाइझेशन',
    logSynced: 'लॉग सिंक झाला',
    shiftHandoffTitle: 'शिफ्ट हँडऑफ आणि बेड सेन्सस',
    activeOnDuty: 'ड्युटीवर सक्रिय',
    shiftHandoffSubtitle: 'रोस्टर तपशील आणि बेड उपलब्धता',
    btnShiftSchedule: 'शिफ्ट वेळापत्रक',
    dutyNurse: 'ड्युटी नर्स:',
    shift: 'शिफ्ट:',
    thBedCategoryWard: 'बेड श्रेणी आणि वॉर्ड',
    thCensus: 'गणना',
    thOccupancyRate: 'व्याप्ती दर',
    occupiedInpatientBeds: 'भरलेले इनपेशंट बेड',
    occupiedBedsSubtitle: 'जनरल वॉर्ड आणि खाजगी कक्ष',
    activeCare: 'सक्रिय काळजी',
    availableBedsSanitized: 'उपलब्ध बेड (सॅनिटाइज केलेले)',
    availableBedsSubtitle: 'नवीन रुग्ण भरतीसाठी सज्ज',
    ready: 'सज्ज',
    criticalIcuBeds: 'गंभीर / आयसीयू वॉर्ड बेड',
    criticalIcuBedsSubtitle: 'अतिदक्षता देखरेख टेलिमेट्री',
    priorityTriage: 'प्राधान्य ट्रायज',
    observationRecoveryBeds: 'निरीक्षण आणि शस्त्रक्रियेनंतरची रिकव्हरी',
    observationRecoverySubtitle: 'शस्त्रक्रियेनंतरची पुनर्प्राप्ती देखरेख',
    monitored: 'निरीक्षणाखाली',
    capacity: 'क्षमता:',
    beds: 'बेड',
    availableForAdmission: 'दाखल करण्यासाठी उपलब्ध',
    liveTelemetryTitle: 'थेट रुग्ण व्हायटल्स टेलिमेट्री',
    liveTelemetrySubtitle: 'रीअल-टाइम आयसीयू आणि इनपेशंट टेलिमेट्री प्रवाह',
    monitoring: 'निरीक्षण:',
    btnRecordFullVitals: 'संपूर्ण व्हायटल्स नोंदवा',
    aiAlertCenterTitle: 'एआय क्लिनिकल अलर्ट सेंटर आणि इनसाइट्स',
    aiAlertCenterSubtitle: 'अंदाजित इशारे आणि रीअल-टाइम क्लिनिकल त्रुटी सूचना',
    aiTriageEngine: 'एआय ट्रायज इंजिन',
    trendingUp: 'सुधारणा होत आहे',
    attentionNeeded: 'लक्षाची गरज',
    aiAnalyzedSubtitle: 'रुग्ण टेलिमेट्रीनुसार सतत विश्लेषण',
    btnViewAllAlerts: 'सर्व सूचना पहा',
    quickNavTitle: 'नर्स स्टेशन जलद नेव्हिगेशन',
    quickNavSubtitle: 'प्राथमिक इनपेशंट कामासाठी थेट शॉर्टकट',
    openPage: 'पृष्ठ उघडा',
    terminalId: 'नर्स स्टेशन टर्मिनल: #NS-04',
    activeSession: 'सक्रिय सत्र',
    viewAll: 'सर्व',
    viewPatients: 'रुग्ण',
    viewMedications: 'औषधे',
    viewActivities: 'हालचाली',
    viewCensus: 'जनगणना',
    selectPatientFirstRequired: '-- प्रथम रुग्ण निवडा (आवश्यक) --',
    selectPatientFirst: '-- प्रथम रुग्ण निवडा --',
    loadingAppointments: 'भेटी लोड होत आहेत...',
    noCompletedAppointments: '-- या रुग्णासाठी कोणतीही पूर्ण झालेली भेट आढळली नाही --',
    confirmBroadcastCodeBlue: 'पुष्टी करा आणि कोड ब्लू प्रसारित करा',
    broadcastingCodeBlue: 'कोड ब्लू प्रसारित होत आहे...',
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
    tabPrescriptions: 'प्रिस्क्रिप्शन',
    tabInactivePrescriptions: 'निष्क्रिय प्रिस्क्रिप्शन',
    searchPlaceholder: 'रुग्ण, औषध, आयडी शोधा...',
    filterAll: 'सर्व',
    filterDue: 'देय',
    filterGiven: 'दिलेले',
    filterMissed: 'चुकलेले',
    thLogId: 'लॉग आयडी',
    thMedicationId: 'औषध आयडी',
    thPatient: 'रुग्णाचे नाव',
    thMedicineDosage: 'औषध आणि डोस',
    thFrequency: 'वारंवारता (फ्रीक्वेंसी)',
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
    tabLogHistory: 'औषध लॉग इतिहास',
    allDoctors: 'सर्व डॉक्टर',
    statusUpcoming: 'आगामी',
    statusDue: 'देय',
    statusGiven: 'दिलेले (प्रशासित)',
    statusMissedDelayed: 'चुकलेले / उशिरा',
    btnGive: 'द्या',
    btnMiss: 'चुकले',
    btnLog: 'लॉग नोंदवा',
    btnLogDose: 'डोस लॉग करा',
    btnSaveLog: 'औषध लॉग जतन करा',
    btnDownloadPrescription: 'प्रिस्क्रिप्शन डाउनलोड करा',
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
    thBed: 'बेड (Bed)',
    thTemperature: 'तापमान (Temp)',
    thBp: 'रक्तदाब (BP)',
    thPulse: 'नाडी (Pulse)',
    thSpo2: 'SpO2',
    thRecordedAt: 'नोंदवलेली वेळ',
    thStatus: 'स्थिती',
    thAdmissionStatus: 'प्रवेश स्थिती (Adm.)',
    thLatestVitals: 'नवीनतम व्हायटल्स',
    thOptionRecord: 'कृती (Actions)',
    thDutyNurse: 'ड्युटी परिचारिका',
    thClinicalNotes: 'क्लिनिकल नोंदी',
    thActions: 'कृती (Actions)',
    btnUpdate: 'अपडेट करा',
    btnDelete: 'हटवा',
    btnView: 'पहा',
    statusNormal: 'सामान्य',
    statusCriticalWatchlist: 'गंभीर वॉचलिस्ट',
    statusPending: 'प्रलंबित',
    statusAbnormal: 'असामान्य',
    btnUpdatePatientVitals: 'रुग्ण व्हायटल्स अपडेट करा',
    btnUpdateVitalRecord: 'व्हायटल नोंद अपडेट करा',
    btnRecordVitals: 'व्हायटल्स नोंदवा',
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
    tabDailyTasks: 'दैनंदिन कामे',
    tabTasksHistory: 'कामाचा इतिहास',
    btnAdvanceFilter: 'प्रगत फिल्टर',
    advanceTaskFilters: 'प्रगत काम फिल्टर',
    btnResetDefaults: 'डीफॉल्ट रीसेट करा',
    dateFilter: 'तारीख फिल्टर',
    priorityLabel: 'प्राधान्यता',
    sortByLabel: 'क्रमवारी लावा',
    sortPriorityDesc: 'प्राधान्यता (जास्त ते कमी)',
    sortPriorityAsc: 'प्राधान्यता (कमी ते जास्त)',
    sortDueDateDesc: 'नियोजित तारीख (नवीनतम)',
    sortDueDateAsc: 'नियोजित तारीख (सर्वात जुनी)',
    sortCreatedDesc: 'निर्मिती वेळ (नवीनतम)',
    sortCreatedAsc: 'निर्मिती वेळ (सर्वात जुनी)',
    sortStatusDesc: 'स्थिती (Z-A)',
    sortStatusAsc: 'स्थिती (A-Z)',
    filterTypeLabel: 'फिल्टर प्रकार:',
    typeDressing: 'ड्रेसिंग',
    typeLabSample: 'लॅब नमुना संकलन',
    typeVitalsCheck: 'व्हायटल्स तपासणी',
    typeMedication: 'औषध',
    typeMonitorPatient: 'रुग्ण निरीक्षण',
    typeMonitorIv: 'आयव्ही (IV) निरीक्षण',
    btnComplete: 'पूर्ण करा',
    statusDelayed: 'उशिरा',
  },
  shifts: {
    pageTitle: 'शिफ्ट व्यवस्थापन (Shift Management)',
    pageSubtitle: 'थेट शिफ्ट वेळापत्रक, रिअल-टाइम हजेरी चेक-इन/आउट आणि क्लिनिकल हँडओव्हर',
    recordAttendance: 'हजेरी नोंदवा (Record Attendance)',
    scheduledShifts: 'नियोजित शिफ्ट्स',
    scheduledShiftsHint: 'ड्युटी रोटेशन्स नियोजित',
    scheduleShift: 'शिफ्ट वेळापत्रक (Schedule Shift)',
    scheduleNurseShift: 'नर्स शिफ्ट ठरवा (Schedule Nurse Shift)',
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
    weeklyStaffSchedule: 'साप्ताहिक कर्मचारी वेळापत्रक',
    activeSlots: 'सक्रिय स्लॉट्स',
    weeklyScheduleSubtitle: 'तुमच्या नर्सिंग प्रोफाइलसाठी साप्ताहिक ड्युटी वेळापत्रक आणि वॉर्ड रोस्टर',
    activeShiftLabel: 'सक्रिय शिफ्ट:',
    offDutyRest: 'ड्युटी नाही / विश्रांती',
    assignedStaffProfile: 'नेमून दिलेले कर्मचारी तपशील आणि ड्युटी प्रोफाइल',
    staffName: 'कर्मचाऱ्याचे नाव',
    staffIdCode: 'कर्मचारी आयडी / कोड',
    nurseIdCode: 'परिचारिका आयडी / कोड',
    departmentUnit: 'विभाग / युनिट',
    roleLabel: 'भूमिका',
    assignedShiftLabel: 'नियोजित शिफ्ट',
    shiftTimingLabel: 'शिफ्टची वेळ',
    checkedInTime: 'चेक-इन वेळ',
    checkedOutTime: 'चेक-आउट वेळ',
    totalWorkHours: 'एकूण कामाचे तास',
    earlyLogin: 'लवकर लॉगिन',
    lateLogin: 'उशिरा लॉगिन',
    onTimeLogin: 'वेळेवर लॉगिन',
    earlyLogout: 'लवकर लॉगआउट',
    onTimeLogout: 'वेळेवर लॉगआउट',
    activeSession: 'सक्रिय सत्र',
    liveBadge: 'थेट',
    btnCheckIn: 'चेक इन',
    btnCheckOut: 'चेक आउट',
    tabScheduledShifts: 'नियोजित शिफ्ट्स',
    tabAttendanceLog: 'हजेरी लॉग आणि चेक-इन इतिहास',
    tabHandoverNotes: 'हँडओव्हर नोंदी',
    btnScheduleShift: 'शिफ्ट नियोजित करा',
    btnAddHandoverNote: 'हँडओव्हर नोंद जोडा',
    btnCheckInStart: 'चेक इन (ड्युटी सुरू करा)',
    btnCheckOutEnd: 'चेक आउट (ड्युटी समाप्त करा)',
    allShifts: 'सर्व शिफ्ट्स',
    selectShift: 'शिफ्ट निवडा...',
    selectRelievingNurse: 'रिलीव्हिंग परिचारिका निवडा (पर्यायी)...',
    selectPatient: 'रुग्ण निवडा...',
    selectIncomingNurse: 'येणारी परिचारिका निवडा...',
    searchShiftsPlaceholder: 'शिफ्ट, वॉर्ड शोधा...',
    searchAttendancePlaceholder: 'तारीख, शेरा, स्थिती शोधा...',
    noAttendanceRecords: 'कोणत्याही हजेरीच्या नोंदी आढळल्या नाहीत.',
    days: {
      Mon: 'सोमवार',
      Tue: 'मंगळवार',
      Wed: 'बुधवार',
      Thu: 'गुरुवार',
      Fri: 'शुक्रवार',
      Sat: 'शनिवार',
      Sun: 'रविवार',
    },
  },
  lab: {
    pageTitle: 'लॅब आणि तपासणी अहवाल',
    pageSubtitle: 'प्रयोगशाळा चाचणी विनंत्या, बेडसाइड नमुने संकलन आणि निदान अहवाल ट्रॅक करा',
    collectSample: 'नमुना संकलित करा',
    refreshLabData: 'रिफ्रेश',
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
    priorityLabel: 'प्राधान्यता',
    statusLabel: 'स्थिती',
    allStatuses: 'सर्व स्थिती',
    priorityStat: 'STAT / गंभीर',
    statusPendingOrdered: 'प्रलंबित / ऑर्डर केलेले',
    statusCollected: 'संकलित',
    statusInTransit: 'प्रवासात',
    statusInProgress: 'प्रगतीपथावर',
    btnTrack: 'ट्रॅक करा',
    btnTrackSample: 'नमुना ट्रॅक करा',
    btnReport: 'अहवाल',
    btnDispatchToLab: 'लॅबकडे पाठवा',
    btnPrintSpecimen: 'नमुना तपशील प्रिंट करा',
    btnConfirmRegisterSample: 'पुष्टी करा आणि नमुना नोंदवा',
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
    btnSendUpdate: 'क्लिनिकल अपडेट नोंदवा',
    btnTriggerCodeBlue: 'आणीबाणी कोड ब्लू अलर्ट जारी करा',
    channelPhysicians: 'वैद्यकीय डॉक्टर पथक',
    channelStaff: 'ड्युटी नर्सिंग कर्मचारी',
    channelEmergency: 'आणीबाणी आणि आयसीयू विभाग',
    tabPatientUpdates: 'रुग्ण नोंद अद्यतने',
    tabEmergencyAlerts: 'आणीबाणी सूचना',
    activePatient: 'सक्रिय रुग्ण',
    physicianCommSubtitlePrefix: 'गैर-आणीबाणी हँडऑफ नोंद किंवा शंका पाठवा:',
    updatesTableTitle: 'रुग्ण नोंद अद्यतने तक्ता',
    clinicalStatusUpdatesFor: 'क्लिनिकल स्थिती अद्यतने:',
    btnRecordPatientUpdate: 'रुग्ण अपडेट नोंदवा',
    btnFetchUpdates: 'अद्यतने आणा',
    allSeverities: 'सर्व तीव्रता पातळ्या',
    severityNormal: 'सामान्य (NORMAL)',
    severityWarning: 'इशारा (WARNING)',
    severityCritical: 'गंभीर (CRITICAL)',
    searchUpdatesPlaceholder: 'अपडेट आयडी, प्रकार, संदेश किंवा परिचारिकानुसार शोधा...',
    noUpdatesTitle: 'कोणतेही रुग्ण नोंद अद्यतन सापडले नाही',
    noUpdatesDescPrefix: 'अद्याप कोणतेही क्लिनिकल अद्यतन नोंदवलेले नाही:',
    btnRecordClinicalUpdate: 'रुग्ण क्लिनिकल अद्यतन नोंदवा',
    thUpdateId: 'अपडेट आयडी',
    thPatient: 'रुग्ण',
    thUpdateType: 'अपडेट प्रकार',
    thSeverity: 'तीव्रता',
    thMessage: 'क्लिनिकल अपडेट संदेश',
    thRecordedBy: 'नोंदवणारे',
    thCreatedAt: 'तयार केलेली वेळ',
    thAction: 'कृती',
    alertsTableTitle: 'आणीबाणी सूचना लॉग तक्ता',
    btnEmergencyAlert: 'आणीबाणी सूचना',
    btnRefetchAlerts: 'पुन्हा आणा',
    allPatients: 'सर्व रुग्ण',
    selectedPatient: 'निवडलेला रुग्ण',
    statusAcknowledged: 'मान्यताप्राप्त (Acknowledged)',
    severityNormalRoutine: 'सामान्य / नियमित',
    severityWarningElevated: 'इशारा / वाढलेली',
    severityCriticalUrgent: 'गंभीर / तातडीचे',
    typeStatusUpdate: 'स्थिती अद्यतन',
    typeClinicalObservation: 'क्लिनिकल निरीक्षण',
    typeDoctorCommunication: 'डॉक्टर संवाद',
    typeMedicationNote: 'औषध नोंद',
    typePostOpCheck: 'शस्त्रक्रियेनंतरची तपासणी',
    selectAppt: 'भेट निवडा',
    btnBroadcastAlert: 'सूचना प्रसारित करा',
    btnBroadcastAlertTo: 'सूचना पाठवा:',
    btnDeleteAlert: 'सूचना हटवा',
    btnCodeBlueQuick: 'त्वरित कोड ब्लू',
  },
};
