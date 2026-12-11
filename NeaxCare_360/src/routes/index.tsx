import { Routes, Route, Navigate } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { ProtectedRoute } from './ProtectedRoute';
import { AuthLayout } from '@/layouts/AuthLayout';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { HospitalAdminDashboard } from '@/components/dashboards/HospitalAdminDashboard';
import { DoctorDashboard } from '@/components/dashboards/DoctorDashboard';
import { NurseDashboard } from '@/components/dashboards/NurseDashboard';
import { ReceptionDashboard } from '@/components/dashboards/ReceptionDashboard';
import { AccountantDashboard } from '@/components/dashboards/AccountantDashboard';
import { LabDashboard } from '@/components/dashboards/LabDashboard';
import { PatientsPage } from '@/pages/PatientsPage';
import { DoctorManagementPage } from '@/pages/DoctorManagementPage';
import { StaffManagementPage } from '@/pages/StaffManagementPage';
import { DepartmentManagementPage } from '@/pages/DepartmentManagementPage';
import { BedAllocationPage } from '@/pages/BedAllocationPage';
import { RoomChargesSetupPage } from '@/pages/RoomChargesSetupPage';
import { AppointmentsPage } from '@/pages/AppointmentsPage';
import { ConfirmVisitListPage } from '@/pages/ConfirmVisitListPage';
import { BillingPage } from '@/pages/BillingPage';
import { ExpensesPage } from '@/pages/ExpensesPage';
import { InsurancePage } from '@/pages/InsurancePage';
import { InventoryPage } from '@/pages/InventoryPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { ProfilePage } from '@/pages/Profile/ProfilePage';
import { SettingsPage } from '@/pages/SettingsPage';
import { TransactionHistoryPage } from '@/pages/TransactionHistoryPage';
import { PrescriptionManagementPage } from '@/pages/PrescriptionManagementPage';
import { MedicalRecordsPage } from '@/pages/MedicalRecordsPage';
import { LabReportsPage } from '@/pages/LabReportsPage';
import { DoctorNurseManagementPage } from '@/pages/DoctorNurseManagementPage';
import { NurseManagementPage } from '@/pages/NurseManagementPage';
import { PatientAIAssistantPage } from '@/pages/PatientAIAssistantPage';
import { AIVoiceReminderPage } from '@/pages/ai/AIVoiceReminderPage';
import { AIMessageReminderPage } from '@/pages/ai/AIMessageReminderPage';
import { AIEmailReminderPage } from '@/pages/ai/AIEmailReminderPage';
import { AIWhatsAppAutoReplyPage } from '@/pages/ai/AIWhatsAppAutoReplyPage';
import { AIIncomingCallPage } from '@/pages/ai/AIIncomingCallPage';
import { AIFAQSupportBotPage } from '@/pages/ai/AIFAQSupportBotPage';
import { AIDashboardInsightsPage } from '@/pages/ai/AIDashboardInsightsPage';
import { AIRevenueForecastPage } from '@/pages/ai/AIRevenueForecastPage';
import {
  CmsICUDashboardPage,
  CmsLiveMonitoringPage,
  CmsCriticalAlertsPage,
  CmsVitalHistoryPage,
  CmsReportsPage,
} from '@/pages/clinical-monitoring';
import {
  PharmacyBillingPage,
  PharmacyDashboardPage,
  PharmacyInventoryPage,
  PharmacyMedicinesPage,
  PharmacyPrescriptionsPage,
  PharmacyPurchasesPage,
  PharmacyReportsPage,
  PharmacySuppliersPage,
} from '@/modules/pharmacy/pages';
import { VoiceAiControlCenterPage } from '@/modules/voice-ai/pages';
import {
  NurseVitalsPage,
  NurseMedicationsPage,
  NurseTasksPage,
  NurseLabPage,
  NurseCommunicationPage,
  NurseShiftsPage,
} from '@/modules/nurse/pages';
import {
  TokenQueuePage,
  ReceptionBillingPage,
  CheckInCheckOutPage,
} from '@/modules/reception/pages';
import {
  LabPatientTestManagementPage,
  LabTestOrderManagementPage,
  LabSampleCollectionPage,
  LabTestProcessingPage,
  LabReportApprovalPage,
  LabResultSharingPage,
  LabAnalyticsPage,
  LabReportsManagementPage,
} from '@/modules/lab/pages';
import { PatientPortalGuard } from '@/modules/patient/routes/PatientPortalGuard';
import { PatientAuthLayout } from '@/modules/patient/layouts/PatientAuthLayout';
import { PatientPortalLayout } from '@/modules/patient/layouts/PatientPortalLayout';
import {
  PatientLoginPage,
  PatientDashboardPage,
  PatientProfilePage,
  PatientAppointmentsPage,
  PatientRecordsPage,
  PatientLabReportsPage,
  PatientPrescriptionsPage,
  PatientBillingPage,
  PatientDocumentsPage,
  PatientDischargeSummaryPage,
  PatientHealthSummaryPage,
  PatientNotificationsPage,
  PatientSettingsPage,
  PatientSelectionPage,
} from '@/modules/patient/pages';

import { DoctorConsultationPage } from '@/pages/DoctorConsultationPage';
import { IpdAdmissionsPage } from '@/pages/IpdAdmissionsPage';
import { DischargeClearancesPage } from '@/pages/DischargeClearancesPage';
import { HousekeepingQueuePage } from '@/pages/HousekeepingQueuePage';
import { EmergencyTriagePage } from '@/pages/EmergencyTriagePage';
import { RadiologyModulePage } from '@/pages/RadiologyModulePage';
import { PharmacyDispensePage } from '@/pages/PharmacyDispensePage';
import { BoraHospitalPage } from '../../Hospitals Apppoitment Pages/Bora Hospital';

function NurseManagementRoute() {
  const { activeRole } = useApp();
  if (activeRole === 'admin') return <NurseManagementPage />;
  return <DoctorNurseManagementPage />;
}

function RoleDashboard() {
  const { activeRole } = useApp();
  switch (activeRole) {
    case 'admin': return <HospitalAdminDashboard />;
    case 'doctor': return <DoctorDashboard />;
    case 'nurse': return <NurseDashboard />;
    case 'reception': return <ReceptionDashboard />;
    case 'accountant': return <AccountantDashboard />;
    case 'pharmacy': return <PharmacyDashboardPage />;
    case 'lab': return <LabDashboard />;
    case 'housekeeping': return <HousekeepingQueuePage />;
    case 'radiology': return <RadiologyModulePage />;
    default: return <HospitalAdminDashboard />;
  }
}

function RootRedirect() {
  const { currentUser } = useApp();
  if (!currentUser) return <Navigate to="/login" replace />;
  const role = currentUser.role;
  if (role === 'housekeeping') return <Navigate to={`/${role}/housekeeping`} replace />;
  if (role === 'radiology') return <Navigate to={`/${role}/radiology-orders`} replace />;
  return <Navigate to={`/${role}/dashboard`} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<AuthLayout><LoginPage /></AuthLayout>} />
      <Route path="/register" element={<AuthLayout><RegisterPage /></AuthLayout>} />
      <Route path="/patients" element={<PatientAIAssistantPage />} />
      <Route path="/hospital/bora-9f4c2a8e1d7b" element={<Navigate to="/hospital/bora-9f4c2a8e1d7b/book-appointment" replace />} />
      <Route path="/hospital/bora-9f4c2a8e1d7b/*" element={<BoraHospitalPage />} />
      <Route path="/patient/login" element={<PatientAuthLayout><PatientLoginPage /></PatientAuthLayout>} />
      <Route
        path="/patient/select-patient"
        element={
          <PatientPortalGuard>
            <PatientSelectionPage />
          </PatientPortalGuard>
        }
      />
      <Route
        path="/patient"
        element={
          <PatientPortalGuard>
            <PatientPortalLayout />
          </PatientPortalGuard>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<PatientDashboardPage />} />
        <Route path="profile" element={<PatientProfilePage />} />
        <Route path="appointments" element={<PatientAppointmentsPage />} />
        <Route path="book" element={<Navigate to="/patient/appointments" replace />} />
        <Route path="records" element={<PatientRecordsPage />} />
        <Route path="lab-reports" element={<PatientLabReportsPage />} />
        <Route path="prescriptions" element={<PatientPrescriptionsPage />} />
        <Route path="billing" element={<PatientBillingPage />} />
        <Route path="documents" element={<PatientDocumentsPage />} />
        <Route path="discharge-summary" element={<PatientDischargeSummaryPage />} />
        <Route path="health-summary" element={<PatientHealthSummaryPage />} />
        <Route path="notifications" element={<PatientNotificationsPage />} />
        <Route path="settings" element={<PatientSettingsPage />} />
      </Route>
      <Route path="/" element={<RootRedirect />} />
      <Route
        path="/:role"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<RoleDashboard />} />
        <Route path="reception-dashboard" element={<RoleDashboard />} />
        <Route path="pharmacy-dashboard" element={<PharmacyDashboardPage />} />
        <Route path="pharmacy-medicines" element={<PharmacyMedicinesPage />} />
        <Route path="medicines" element={<PharmacyMedicinesPage />} />
        <Route path="pharmacy-inventory" element={<PharmacyInventoryPage />} />
        <Route path="inventory" element={<InventoryPage />} />
        <Route path="pharmacy-prescriptions" element={<PharmacyPrescriptionsPage />} />
        <Route path="prescriptions" element={<PharmacyPrescriptionsPage />} />
        <Route path="pharmacy-dispense" element={<PharmacyDispensePage />} />
        <Route path="dispense" element={<PharmacyDispensePage />} />
        <Route path="dispense-returns" element={<PharmacyDispensePage />} />
        <Route path="pharmacy-billing" element={<PharmacyBillingPage />} />
        <Route path="pharmacy-suppliers" element={<Navigate to="../pharmacy-inventory?tab=suppliers" replace />} />
        <Route path="suppliers" element={<Navigate to="../pharmacy-inventory?tab=suppliers" replace />} />
        <Route path="pharmacy-vendors" element={<Navigate to="../pharmacy-inventory?tab=vendors" replace />} />
        <Route path="vendors" element={<Navigate to="../pharmacy-inventory?tab=vendors" replace />} />

        <Route path="pharmacy-purchases" element={<PharmacyPurchasesPage />} />
        <Route path="purchases" element={<PharmacyPurchasesPage />} />
        <Route path="pharmacy-reports" element={<PharmacyReportsPage />} />
        <Route path="pharmacy-settings" element={<SettingsPage />} />
        <Route path="consultation" element={<DoctorConsultationPage />} />
        <Route path="consultation/:appointmentId" element={<DoctorConsultationPage />} />
        <Route path="admissions" element={<IpdAdmissionsPage />} />
        <Route path="admissions/new" element={<IpdAdmissionsPage />} />
        <Route path="discharge-clearances" element={<DischargeClearancesPage />} />
        <Route path="housekeeping" element={<HousekeepingQueuePage />} />
        <Route path="emergency" element={<EmergencyTriagePage />} />
        <Route path="radiology-orders" element={<RadiologyModulePage />} />
        <Route path="radiology-schedule" element={<RadiologyModulePage />} />
        <Route path="radiology-processing" element={<RadiologyModulePage />} />
        <Route path="radiology-reports" element={<RadiologyModulePage />} />
        <Route path="nurse-vitals" element={<NurseVitalsPage />} />
        <Route path="nurse-medications" element={<NurseMedicationsPage />} />
        <Route path="nurse-tasks" element={<NurseTasksPage />} />
        <Route path="nurse-lab" element={<NurseLabPage />} />
        <Route path="nurse-communication" element={<NurseCommunicationPage />} />
        <Route path="nurse-shifts" element={<NurseShiftsPage />} />
        <Route path="reception-token-queue" element={<TokenQueuePage />} />
        <Route path="token-queue" element={<TokenQueuePage />} />
        <Route path="queue" element={<TokenQueuePage />} />
        <Route path="reception-billing" element={<ReceptionBillingPage />} />
        <Route path="reception-check-in" element={<CheckInCheckOutPage />} />
        <Route path="check-in" element={<CheckInCheckOutPage />} />
        <Route path="check-out" element={<CheckInCheckOutPage />} />
        <Route path="checkin" element={<CheckInCheckOutPage />} />
        <Route path="checkout" element={<CheckInCheckOutPage />} />
        <Route path="patients" element={<PatientsPage />} />
        <Route path="doctor-management" element={<DoctorManagementPage />} />
        <Route path="department-management" element={<DepartmentManagementPage />} />
        <Route path="staff-management" element={<StaffManagementPage />} />
        <Route path="bed-allocation" element={<BedAllocationPage />} />
        <Route path="room-charges-setup" element={<RoomChargesSetupPage />} />
        <Route path="appointments" element={<AppointmentsPage />} />
        <Route path="confirm-visit-list" element={<ConfirmVisitListPage />} />
        <Route path="billing" element={<BillingPage />} />
        <Route path="expenses" element={<ExpensesPage />} />
        <Route path="insurance" element={<InsurancePage />} />
        <Route path="transaction-history" element={<TransactionHistoryPage />} />
        <Route path="inventory" element={<InventoryPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="prescription-management" element={<PrescriptionManagementPage />} />
        <Route path="medical-records" element={<MedicalRecordsPage />} />
        <Route path="lab-reports" element={<LabReportsPage />} />
        <Route
          path="nurse-management"
          element={
            <NurseManagementRoute />
          }
        />
        <Route path="lab-patient-test-management" element={<LabPatientTestManagementPage />} />
        <Route path="lab-test-orders" element={<LabTestOrderManagementPage />} />
        <Route path="lab-samples" element={<LabSampleCollectionPage />} />
        <Route path="lab-processing" element={<LabTestProcessingPage />} />
        <Route path="lab-report-approval" element={<LabReportsManagementPage />} />
        <Route path="lab-result-sharing" element={<LabResultSharingPage />} />
        <Route path="lab-analytics" element={<LabAnalyticsPage />} />
        <Route path="lab-reports-management" element={<LabReportsManagementPage />} />
        <Route path="voice-ai" element={<VoiceAiControlCenterPage />} />
        <Route path="ai-voice-reminder" element={<AIVoiceReminderPage />} />
        <Route path="ai-message-reminder" element={<AIMessageReminderPage />} />
        <Route path="ai-email-reminder" element={<AIEmailReminderPage />} />
        <Route path="ai-incoming-call" element={<AIIncomingCallPage />} />
        <Route path="ai-whatsapp" element={<AIWhatsAppAutoReplyPage />} />
        <Route path="ai-faq" element={<AIFAQSupportBotPage />} />
        <Route path="ai-insights" element={<AIDashboardInsightsPage />} />
        <Route path="ai-revenue-forecast" element={<AIRevenueForecastPage />} />
        <Route path="cms-icu-dashboard" element={<CmsICUDashboardPage />} />
        <Route path="cms-live-monitoring" element={<CmsLiveMonitoringPage />} />
        <Route path="cms-critical-alerts" element={<CmsCriticalAlertsPage />} />
        <Route path="cms-vital-history" element={<CmsVitalHistoryPage />} />
        <Route path="cms-reports" element={<CmsReportsPage />} />
        <Route path="housekeeping" element={<HousekeepingQueuePage />} />
        <Route path="emergency" element={<EmergencyTriagePage />} />
      </Route>
      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}
