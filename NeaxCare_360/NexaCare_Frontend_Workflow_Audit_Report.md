# NexaCare Frontend Workflow Audit Report

**Project:** NeaxCare_360 (NexaCare Hospital Management System Frontend)  
**Audit type:** Inspect only — no code was modified  
**Audit date:** 21 August 2026  
**Scope:** Entire `src/` tree — pages, routes, RBAC, navigation, API services, contexts, mock data  

---

# 1. Executive Summary

| Question | Verdict |
| -------- | ------- |
| Is the frontend architecture correct? | **Partially yes** — modular React/TS with role-prefixed routes, Axios API layer, Context + TanStack Query is a sound base |
| Is the complete patient workflow available? | **No** — OPD front-desk path is partial; IPD admission/treatment/discharge/housekeeping/emergency/radiology are largely missing or fragmented |
| Overall completion estimate | **~45–55%** of the master patient journey (stronger on registration, appointments, pharmacy catalog, lab ops, bed allocate/release; weak on clinical consultation workspace, IPD lifecycle, discharge clearances) |
| Major gaps | No unified doctor consultation workspace; no IPD admission module; no IPD daily bed charge; no radiology module; no ED triage/ESI; no housekeeping role/flow; status vocabularies inconsistent across appointment/visit/token layers |
| Critical blockers | Queue → doctor consultation handoff broken; “Send to Pharmacy” does not call API; bed charge missing from create/edit + billing auto-calc; discharge is only bed release; ProtectedRoute blocks several aliased routes |

**Bottom line:** The frontend supports a **partial OPD journey** (register → book → check-in → reception queue → separate doctor pages for Rx/records/labs → billing) but **cannot end-to-end follow** Registration → … → Discharge → Bed Cleaning → Available as one coherent clinical workflow.

---

# 2. Frontend Architecture Review

| Area | Status | Finding | Severity |
| ---- | ------ | ------- | -------- |
| Routing | Partial | `BrowserRouter` + `/:role/*` in `src/routes/index.tsx`; patient portal separate; several page files exist without routes (AI extras, StaffSchedule) | Medium |
| Pages | Partial | Rich page set for admin/reception/pharmacy/lab; missing IPD, ED, radiology, housekeeping, consultation workspace | High |
| Components | Good | Shared dashboards, layout, bed-allocation devices, appointment booking modal, reception modals | Low |
| API Services | Partial | Central `src/api/api.js` (~274 endpoints) + module services; many pages hybrid API + mock/localStorage fallback | High |
| RBAC | Partial | 7 staff roles + patient portal; page allowlist via `ROLE_NAV_ITEMS`; no fine-grained permissions; aliases (`queue`, `check-in`) blocked by `ProtectedRoute` | High |
| State Management | Partial | App/Pharmacy/Lab/Patient/AI contexts + React Query; dual sources of truth (page APIs vs AppContext demo data) | Medium |
| Navigation | Partial | Role sidebars from `useRoleNav.ts`; nurse-vitals & insurance unreachable via nav/RBAC; AI/CMS as extra sections | Medium |

---

# 3. Complete Page Inventory

Routes use pattern `/{role}/{page}` unless noted. Roles listed are those with **nav allowlist** access (or special ProtectedRoute exceptions).

| Module | Page | File Path | Route | Roles | API | Status |
| ------ | ---- | --------- | ----- | ----- | --- | ------ |
| Auth | Login | `src/pages/LoginPage.tsx` | `/login` | Public | Auth APIs | Complete |
| Auth | Register | `src/pages/RegisterPage.tsx` | `/register` | Public | Auth APIs | Complete |
| Public AI | Patient AI Assistant | `src/pages/PatientAIAssistantPage.tsx` | `/patients` | Public | Mixed / simulated | Partial |
| Core | Role Dashboard | `src/components/dashboards/*` | `/:role/dashboard` | All roles | Mixed | Partial |
| Registration | Patients | `src/pages/PatientsPage.tsx` | `/:role/patients` | admin, doctor, nurse, reception | Patients APIs | Complete (no duplicate guard) |
| Appointments | Appointments | `src/pages/AppointmentsPage.tsx` | `/:role/appointments` | admin, doctor, reception | Appointments APIs | Partial |
| Appointments | Confirm Visit List | `src/pages/ConfirmVisitListPage.tsx` | `/:role/confirm-visit-list` | roles with appointments | `getConfirmedVisitsApi` | Partial (read-only) |
| Appointments | Book modal | `src/components/appointments/BookAppointmentModal.tsx` | (modal) | Via appointments | create + optional token | Partial |
| Reception | Token / Queue | `src/modules/reception/pages/TokenQueuePage.tsx` | `/:role/reception-token-queue` | reception only | Hybrid + localStorage | Partial |
| Reception | Check-In / Out | `src/modules/reception/pages/CheckInCheckOutPage.tsx` | `/:role/reception-check-in` | reception only | Hybrid + mockVisits | Partial |
| Reception | Reception Billing | `src/modules/reception/pages/ReceptionBillingPage.tsx` | `/:role/reception-billing` | reception | Billing APIs + local fallback | Partial |
| Clinical | Prescriptions | `src/pages/PrescriptionManagementPage.tsx` | `/:role/prescription-management` | doctor | Prescription APIs | Partial |
| Clinical | Medical Records | `src/pages/MedicalRecordsPage.tsx` | `/:role/medical-records` | doctor | Medical record APIs | Partial |
| Clinical | Lab Reports (doctor) | `src/pages/LabReportsPage.tsx` | `/:role/lab-reports` | doctor | Lab APIs | Partial |
| Beds | Bed Allocation | `src/pages/BedAllocationPage.tsx` | `/:role/bed-allocation` | admin | Floors/rooms/beds APIs | Partial (no daily charge) |
| Billing | Billing | `src/pages/BillingPage.tsx` | `/:role/billing` | admin, accountant | Billing APIs | Partial |
| Billing | Expenses | `src/pages/ExpensesPage.tsx` | `/:role/expenses` | accountant | Expenses APIs | Complete-ish |
| Billing | Transactions | `src/pages/TransactionHistoryPage.tsx` | `/:role/transaction-history` | accountant | Transaction APIs | Complete-ish |
| Billing | Insurance | `src/pages/InsurancePage.tsx` | `/:role/insurance` | **None in ROLE_NAV** | Mock only | Dead / mock |
| Admin | Doctors | `src/pages/DoctorManagementPage.tsx` | `/:role/doctor-management` | admin | Doctors APIs | Complete-ish |
| Admin | Departments | `src/pages/DepartmentManagementPage.tsx` | `/:role/department-management` | admin | Departments APIs | Complete-ish |
| Admin | Staff | `src/pages/StaffManagementPage.tsx` | `/:role/staff-management` | admin | Staff APIs | Complete-ish |
| Inventory | Inventory | `src/pages/InventoryPage.tsx` | `/:role/inventory` | admin | Inventory APIs | Partial |
| Reports | Reports | `src/pages/ReportsPage.tsx` | `/:role/reports` | admin, doctor, accountant | Analytics APIs | Partial |
| Shared | Notifications | `src/pages/NotificationsPage.tsx` | `/:role/notifications` | All | Mixed | Partial |
| Shared | Profile | `src/pages/ProfilePage.tsx` | `/:role/profile` | All | Settings/user | Partial |
| Shared | Settings | `src/pages/SettingsPage.tsx` | `/:role/settings` | All | Settings APIs | Partial |
| Pharmacy | Dashboard | `src/modules/pharmacy/pages/PharmacyDashboardPage.tsx` | `/:role/pharmacy-dashboard` | pharmacy | Hybrid | Partial |
| Pharmacy | Medicines | `.../PharmacyMedicinesPage.tsx` | `pharmacy-medicines` | pharmacy | Hybrid | Partial |
| Pharmacy | Inventory | `.../PharmacyInventoryPage.tsx` | `pharmacy-inventory` | pharmacy | Hybrid | Partial |
| Pharmacy | Prescriptions | `.../PharmacyPrescriptionsPage.tsx` | `pharmacy-prescriptions` | pharmacy | Hybrid | Partial |
| Pharmacy | Billing | `.../PharmacyBillingPage.tsx` | `pharmacy-billing` | pharmacy, accountant | Hybrid | Partial |
| Pharmacy | Suppliers | `.../PharmacySuppliersPage.tsx` | `pharmacy-suppliers` | pharmacy | Hybrid | Partial |
| Pharmacy | Purchases | `.../PharmacyPurchasesPage.tsx` | `pharmacy-purchases` | pharmacy | Hybrid | Partial |
| Pharmacy | Reports | `.../PharmacyReportsPage.tsx` | `pharmacy-reports` | pharmacy | Hybrid | Partial |
| Lab | Patient Tests | `src/modules/lab/pages/LabPatientTestManagementPage.tsx` | `lab-patient-test-management` | lab | Hybrid | Partial |
| Lab | Test Orders | `LabTestOrderManagementPage.tsx` | `lab-test-orders` | lab | Hybrid | Partial |
| Lab | Samples | `LabSampleCollectionPage.tsx` | `lab-samples` | lab | Hybrid | Partial |
| Lab | Processing | `LabTestProcessingPage.tsx` | `lab-processing` | lab | Hybrid | Partial |
| Lab | Report Approval | `LabReportApprovalPage.tsx` | `lab-report-approval` | lab | Hybrid | Partial |
| Lab | Result Sharing | `LabResultSharingPage.tsx` | `lab-result-sharing` | lab | Local demo share | Partial |
| Lab | Analytics | `LabAnalyticsPage.tsx` | `lab-analytics` | lab | Context/simulated TAT | Partial |
| Nurse | Vitals | `NurseVitalsPage.tsx` | `nurse-vitals` | **Not in ROLE_NAV** | API + seed | Unreachable via RBAC |
| Nurse | Medications | `NurseMedicationsPage.tsx` | `nurse-medications` | nurse | Nurse med APIs | Partial |
| Nurse | Tasks | `NurseTasksPage.tsx` | `nurse-tasks` | nurse | Mock | Mock |
| Nurse | Lab | `NurseLabPage.tsx` | `nurse-lab` | nurse | Mock (AppContext) | Mock |
| Nurse | Communication | `NurseCommunicationPage.tsx` | `nurse-communication` | nurse | Mock | Mock |
| Nurse | Shifts | `NurseShiftsPage.tsx` | `nurse-shifts` | nurse | Mock | Mock |
| CMS | ICU Dashboard | `CmsICUDashboardPage.tsx` | `cms-icu-dashboard` | admin, doctor, nurse | ICU APIs | Partial |
| CMS | Live Monitoring | `CmsLiveMonitoringPage.tsx` | `cms-live-monitoring` | admin, doctor, nurse | ICU APIs | Partial |
| CMS | Critical Alerts | `CmsCriticalAlertsPage.tsx` | `cms-critical-alerts` | admin, doctor, nurse | ICU APIs | Partial |
| CMS | Vital History | `CmsVitalHistoryPage.tsx` | `cms-vital-history` | admin, doctor, nurse | ICU APIs | Partial |
| CMS | Reports | `CmsReportsPage.tsx` | `cms-reports` | admin, doctor, nurse | ICU APIs | Partial |
| AI | Voice AI Center | `VoiceAiControlCenterPage.tsx` | `voice-ai` | admin | Voice APIs + mock | Partial |
| AI | WhatsApp / Reminders / FAQ / Insights / Revenue | `src/pages/ai/*` | `ai-*` | admin, reception, doctor | Mixed | Partial |
| Patient Portal | Login → Settings | `src/modules/patient/pages/*` | `/patient/*` | Patient (separate) | Largely mock demo OTP | Mock-heavy |
| Orphan | Staff Schedule | `StaffSchedulePage.tsx` | **No route** | — | — | Unreachable |
| Orphan | AI Appointment Assistant | `AIAppointmentAssistantPage.tsx` | **No route** | — | Mock | Unreachable |
| Orphan | Extra AI pages | `AIBedOccupancyPage`, `AIBillingSuggestionsPage`, etc. | **No route** | — | Mock data | Unreachable |

**Aliased routes registered but blocked by `ProtectedRoute` (not in `ROLE_NAV_ITEMS`):**  
`token-queue`, `queue`, `check-in`, `check-out`, `checkin`, `checkout`, `insurance`, `nurse-vitals`.

---

# 4. End-to-End Flow Audit

| Step | Existing Page | Route | Role | API | Status | Required Change |
| ---- | ------------- | ----- | ---- | --- | ------ | --------------- |
| Registration | PatientsPage | `/:role/patients` | admin, reception, doctor, nurse | Patients CRUD | ⚠️ PARTIAL | Add duplicate check; clearer Patient ID/UHID UX |
| Patient Profile | PatientsPage drawer | same | same | getPatientById, history, docs | ⚠️ PARTIAL | Dedicated profile route optional |
| Appointment | AppointmentsPage | `/:role/appointments` | admin, doctor, reception | Appointments APIs | ⚠️ PARTIAL | Align statuses to BOOKED→… lifecycle |
| Check-in | CheckInCheckOutPage | `reception-check-in` | reception | check-in APIs + local | ⚠️ PARTIAL | Unify status model; remove local-only overrides |
| Queue / Token | TokenQueuePage | `reception-token-queue` | reception | hybrid | ⚠️ PARTIAL | API for Call; doctor visibility |
| Consultation | Fragmented Rx/Records/Labs | doctor pages | doctor | Separate APIs | 🔴 BLOCKED | New consultation workspace; queue handoff |
| OPD Billing | ReceptionBilling / Billing | reception-billing / billing | reception, accountant, admin | Billing APIs | ⚠️ PARTIAL | Link from completed consult |
| Admission | Bed allocate only | bed-allocation | admin | allocateBedApi | ❌ MISSING as IPD | Admission form + doctor Admit action |
| Bed | BedAllocationPage | bed-allocation | admin | beds APIs | ⚠️ PARTIAL | Add IPD daily charge; post-discharge Cleaning |
| Treatment (IPD) | Nurse/CMS partial | nurse-*, cms-* | nurse, doctor | Mixed | ❌ MISSING | IPD chart / treatment page |
| Billing (full) | BillingPage | billing | admin, accountant | Billing APIs | ⚠️ PARTIAL | Aggregate stay bed charges; advances |
| Discharge | releaseBed only | bed-allocation | admin | releaseBedApi | ❌ MISSING | Discharge summary + clearances |
| Bed Cleaning | Status + Make Vacant | bed-allocation | admin | updateBedApi | ⚠️ PARTIAL | Housekeeping role + workflow |
| Bed Available | Make Vacant | bed-allocation | admin | updateBedApi | ⚠️ PARTIAL | Auto after housekeeping complete |

---

# 5. Missing Pages

```text
Page: Doctor Consultation Workspace
Module: Clinical / OPD
Recommended Route: /:role/consultation/:appointmentId
Purpose: Single screen for vitals, complaint, exam, diagnosis, Rx, lab/rad orders, admit/refer/complete
Required Role: Doctor (Admin view-only)
Why Required: Clinical steps are fragmented; queue cannot start consult
Dependencies: Appointments, queue token status, prescriptions, lab orders, beds

Page: IPD Admission
Module: IPD
Recommended Route: /:role/admissions (list) + /:role/admissions/new
Purpose: Admit from consult; admission number, doctor, diagnosis, reason, LOS, bed
Required Role: Doctor, Admin, Reception (limited)
Why Required: Only bed allocate exists; no admission record lifecycle
Dependencies: Patients, beds, billing

Page: IPD Patient Chart / Treatment
Module: IPD
Recommended Route: /:role/ipd/:admissionId
Purpose: Daily notes, vitals, meds, labs, procedures for admitted patients
Required Role: Doctor, Nurse, Admin
Why Required: No IPD treatment module
Dependencies: Admission, nurse vitals, lab, pharmacy

Page: Discharge Management
Module: IPD
Recommended Route: /:role/discharge/:admissionId
Purpose: Summary, pharmacy/billing/doctor clearances, complete discharge
Required Role: Doctor, Billing (accountant), Pharmacy, Admin
Why Required: Only bed release with hardcoded discharge notes
Dependencies: Billing, pharmacy, beds

Page: Housekeeping / Bed Cleaning Queue
Module: Facilities
Recommended Route: /:role/housekeeping
Purpose: Cleaning tasks → mark Available
Required Role: New Housekeeping role (or Admin + Nurse)
Why Required: Cleaning is status-only; no ops queue
Dependencies: Bed statuses after discharge

Page: Emergency / Triage (ESI)
Module: Emergency
Recommended Route: /:role/emergency
Purpose: Fast registration, ESI 1–5, ED queue, treat → admit/refer/discharge
Required Role: Reception, Doctor, Nurse, Admin
Why Required: Only Emergency appointment type / ward type / contact fields
Dependencies: Patients, appointments, beds

Page: Radiology Orders & Reporting
Module: Radiology
Recommended Route: /:role/radiology-*
Purpose: Order → schedule → scan → result → verify → report
Required Role: New Radiology role + Doctor
Why Required: Imaging folded into Lab sample types only
Dependencies: Lab/order APIs or dedicated radiology APIs

Page: Pharmacy Dispense / Returns Desk
Module: Pharmacy
Recommended Route: /:role/pharmacy-dispense (or enhance prescriptions page)
Purpose: Reserve → dispense → stock deduction → Rx status; patient returns
Required Role: Pharmacist
Why Required: Dispense collapsed into invoice; no reserve; weak return
Dependencies: Prescriptions, inventory, billing
```

---

# 6. Existing Pages Requiring Changes

```text
Page: Patients
File: src/pages/PatientsPage.tsx
Route: /:role/patients
Current Behavior: Full CRUD via API; no client duplicate check
Required Change: Pre-create search by phone/UHID; surface Patient ID prominently
Reason: Duplicate patients risk; registration step incomplete vs expected
Roles Affected: reception, admin
API Dependency: searchPatientsApi / filterPatientsApi
Priority: P1

Page: Appointments
File: src/pages/AppointmentsPage.tsx
Route: /:role/appointments
Current Behavior: Scheduled/Completed/Cancelled UI; confirm conflated with complete
Required Change: Explicit BOOKED/CONFIRMED/CHECKED_IN/IN_CONSULTATION statuses & actions
Reason: Status model ≠ master appointment flow
Roles Affected: reception, doctor, admin
API Dependency: appointment status endpoints
Priority: P0

Page: Token Queue
File: src/modules/reception/pages/TokenQueuePage.tsx
Route: /:role/reception-token-queue
Current Behavior: Call Patient is localStorage; reception-only; no doctor handoff
Required Change: Persist CALL/IN_CONSULTATION via API; notify/open doctor queue
Reason: Breaks queue → consultation chain
Roles Affected: reception, doctor
API Dependency: queue token update APIs
Priority: P0

Page: Check-In / Check-Out
File: src/modules/reception/pages/CheckInCheckOutPage.tsx
Route: /:role/reception-check-in
Current Behavior: Visit statuses + localStorage overrides; skips In Consultation
Required Change: Align with appointment/token statuses; remove dual mock store
Reason: Three status vocabularies
Roles Affected: reception
API Dependency: checkIn/checkOut APIs
Priority: P0

Page: Prescription Management
File: src/pages/PrescriptionManagementPage.tsx
Route: /:role/prescription-management
Current Behavior: CRUD via API; Send to Pharmacy flips local status only
Required Change: Call update prescription API on send; link from consultation
Reason: Doctor→Pharmacy handoff unreliable
Roles Affected: doctor, pharmacy
API Dependency: updatePrescriptionApi
Priority: P0

Page: Bed Allocation
File: src/pages/BedAllocationPage.tsx
Route: /:role/bed-allocation
Current Behavior: Create/edit bed: name, type, status only; release ≠ Cleaning
Required Change: Add IPD Daily Bed Charge on create/edit/list; set Cleaning on discharge; expose to doctor/nurse as needed
Reason: Explicit product requirement; housekeeping flow incomplete
Roles Affected: admin (create/edit); billing consumers
API Dependency: createBedApi/updateBedApi (+ backend fields)
Priority: P0

Page: Billing
File: src/pages/BillingPage.tsx
Route: /:role/billing
Current Behavior: Manual line items incl. Room Rent; no auto daily×days; no advance
Required Change: Consume bed daily charge × chargeable days; advance payments; clearer OPD/IPD aggregation
Reason: IPD bed billing incomplete
Roles Affected: accountant, admin
API Dependency: billing + bed charge fields
Priority: P0

Page: Medical Records
File: src/pages/MedicalRecordsPage.tsx
Route: /:role/medical-records
Current Behavior: Document CRUD; “Discharge Summary” is a document type only
Required Change: Do not treat as discharge workflow substitute — wire from real discharge page
Reason: False sense of discharge support
Roles Affected: doctor
API Dependency: discharge APIs (future)
Priority: P1

Page: Lab Result Sharing
File: src/modules/lab/pages/LabResultSharingPage.tsx
Route: lab-result-sharing
Current Behavior: Local log; auto Delivered
Required Change: Real notify/share API; patient portal delivery
Reason: Notification step is demo-only
Roles Affected: lab
API Dependency: share/notify endpoints
Priority: P1

Page: Insurance
File: src/pages/InsurancePage.tsx
Route: /:role/insurance
Current Behavior: Fully mock; not in ROLE_NAV (unreachable)
Required Change: Either wire API + add to accountant nav, or defer as Future
Reason: Dead route + mock
Roles Affected: accountant, admin
API Dependency: Insurance/TPA APIs
Priority: P3

Page: Nurse Vitals
File: src/modules/nurse/pages/NurseVitalsPage.tsx
Route: nurse-vitals
Current Behavior: Page exists; not in ROLE_NAV_ITEMS → ProtectedRoute redirects
Required Change: Add `nurse-vitals` to nurse nav allowlist
Reason: Unreachable page
Roles Affected: nurse
API Dependency: recordPatientVitalsApi (already used)
Priority: P1

Page: ProtectedRoute / useRoleNav
File: src/routes/ProtectedRoute.tsx, src/hooks/useRoleNav.ts
Route: N/A
Current Behavior: Aliases and insurance/nurse-vitals blocked
Required Change: Allow aliases OR remove dead routes; fix nav/RBAC parity
Reason: Navigation/RBAC inconsistencies
Roles Affected: all
API Dependency: none
Priority: P1
```

---

# 7. Role-Based Changes

| Role | Page | Current Access | Expected Access | Required Change |
| ---- | ---- | -------------- | --------------- | --------------- |
| Hospital Admin (`admin`) | Bed Allocation | Full | Full + daily charge config | Add charge fields |
| Hospital Admin | Queue / Check-in | No nav; reception hard-gate | Oversight view optional | Decide admin read-only access |
| Doctor | Queue / Call / Start Consult | No access | View queue + start consult | New consult page + queue access |
| Doctor | Admit / Discharge | No dedicated actions | Admit + initiate discharge | New pages + actions |
| Reception (`reception`) | Registration → Check-in → Queue → Basic billing | Yes | Same + clearer status chain | Unify statuses |
| Nurse | Vitals | Route blocked | Must access vitals | Add to ROLE_NAV_ITEMS |
| Nurse | IPD treatment | Tasks mock only | IPD chart actions | New IPD + API |
| Pharmacist (`pharmacy`) | Catalog, Rx list, bill | Yes | + Reserve/Dispense/Return + Rx status write-back | Enhance Rx/billing flow |
| Lab (`lab`) | Order→Sample→Process→Approve | Yes (hybrid) | + real notify; optional tech verify | Share API; dual verify |
| Accountant | Billing, pharmacy billing, expenses | Yes | + IPD bed auto charges, advances | Billing enhancements |
| Radiology Staff | — | **Role does not exist** | Radiology module | New role + pages |
| Billing Staff | — | Mapped to **accountant** | Same | Document mapping; no separate role |
| Housekeeping | — | **Role does not exist** | Cleaning → Available | New role + page |
| Super Admin | — | **Not implemented** (unknown→admin) | Optional | Future |

### Actual roles in code (`src/data/roles.ts`)

| Code role | Label | Maps from API aliases |
| --------- | ----- | --------------------- |
| `admin` | Hospital Admin | hospitaladmin, unknown→admin |
| `doctor` | Doctor | doctor |
| `nurse` | Nurse | nurse |
| `reception` | Reception | receptionist |
| `accountant` | Accountant | accountant *(≈ Billing Staff)* |
| `pharmacy` | Pharmacy | pharmacist |
| `lab` | Lab | laboratory, labtechnician |
| (patient portal) | Patient | Separate auth — not `UserRole` |

**Not implemented:** Super Admin, Radiology Technician/Radiologist, Housekeeping, dedicated Billing Staff (use accountant).

---

# 8. Appointment Flow Audit

| Expected status | Frontend support | Page / action | Role | Notes |
| --------------- | ---------------- | ------------- | ---- | ----- |
| BOOKED | ❌ / inbound map only | BookAppointmentModal create | reception, admin, doctor | Not set explicitly; `BOOKED` maps to Waiting in queue |
| CONFIRMED | ⚠️ | Token Confirm → `confirmAppointmentApi` | reception | Also overloaded with Mark Completed on Appointments |
| CHECKED_IN | ⚠️ | Check-In page | reception | Writes `Checked-In` + local override |
| TOKEN_CREATED | ⚠️ | Auto `generateToken` on book / fetch | reception | API optional; local `A-NN` fallback |
| IN_QUEUE | ⚠️ | Token Waiting | reception | localStorage merge |
| CALLED | ⚠️ local only | Call Patient | reception | Not pushed to doctor |
| IN_CONSULTATION | ❌ primary path | Typed but not main transition | — | Gaps in NEXT_STATUS |
| CONSULTATION_COMPLETED | ⚠️ fragmented | Token Complete / appt completed / Rx create | reception / doctor | Multiple meanings |
| CANCELLED | ✅ | Cancel on Appointments / Token | reception, admin, doctor | |
| Reschedule | ✅ | AppointmentsPage | roles with appointments | |

**Doctor cannot:** view reception queue, call patient, or start consultation from queue.

---

# 9. Consultation Flow Audit

| Step | Present? | Where | Notes |
| ---- | -------- | ----- | ----- |
| Vitals | ⚠️ | NurseVitals / AppContext (RBAC issue) | Not in doctor consult UI |
| Chief Complaint | ⚠️ | Booking symptoms; medical record symptoms | Not structured consult step |
| History | ⚠️ | Patient history / records | Fragmented |
| Allergies | ❌ dedicated | — | Not found as consult field |
| Examination | ❌ | — | Missing |
| Diagnosis | ✅ | MedicalRecords (required); patient form | Not tied to visit completion |
| Prescription | ✅ | PrescriptionManagementPage | Separate page |
| Lab Order | ✅ | LabReportsPage | Separate page |
| Radiology Order | ❌ | Document types / lab scan types only | No order workflow |
| Procedure | ❌ | Billing Surgery line only | No clinical procedure order |
| Follow-up | ⚠️ | Appointment type / AI | No post-consult action |
| OPD / ADMIT / REFER | ❌ unified | Admit ≈ bed allocate (admin) | No refer action |
| Complete consultation | ⚠️ | Appt complete / token complete / Rx side-effect | Not one action |

**Admin:** Can manage beds/patients/appointments; does **not** incorrectly get doctor Rx create via doctor-only nav, but lacks a clean view-only clinical record console.

---

# 10. OPD Flow Audit

```text
Consultation Completed  → ⚠️ PARTIAL (multiple completion signals)
OPD                     → ⚠️ PARTIAL (no distinct OPD episode entity; outpatient implied)
Billing                 → ⚠️ PARTIAL (ReceptionBilling consultation-focused; BillingPage general)
Payment                 → ✅ (collect payment on Billing / reception billing)
Invoice                 → ✅
Outstanding             → ✅ (balance_amount / pending)
Checkout                → ⚠️ PARTIAL (check-out requires token Completed)
Receipt                 → ⚠️ PARTIAL (print/download patterns exist; not unified)
```

| Role | OPD capability |
| ---- | -------------- |
| Doctor | Clinical pieces only (no OPD checkout) |
| Reception | Check-in/out, token, basic billing |
| Accountant | Full billing page |
| Admin | Billing + oversight |

---

# 11. IPD Flow Audit

| Step | Status | Evidence |
| ---- | ------ | -------- |
| Doctor → ADMIT | ❌ | No Admit from consultation |
| Admission Record / Number | ❌ | No admission module |
| Admitting Doctor / Diagnosis / Reason / LOS | ❌ | Allocate modal: patient, date, notes only |
| Bed Allocation | ✅ | BedAllocationPage + allocateBedApi |
| IPD Treatment | ❌ | No IPD chart; nurse/CMS are adjacent only |
| IPD Patient List | ❌ | No census page |

**Closest substitute:** Admin bed allocate/release with `admission_date` on bed payload.

---

# 12. Bed Management Audit

| Capability | Status | Detail |
| ---------- | ------ | ------ |
| Bed creation | ⚠️ | Fields: **name**, **type** (General/ICU/Ventilator/Deluxe), **status** |
| Bed edit | ⚠️ | Same fields; status disabled if patient assigned |
| Floor / Room / Ward | ✅ | Floors + rooms (room types include Emergency, ICU, etc.) |
| **IPD Daily Bed Charge** | ❌ **MISSING** | Zero matches for dailyCharge/bedCharge; API types only `name/type/status` |
| Availability check | ✅ | Status filters + Available allocate |
| Allocate → Occupied | ✅ | allocateBedApi |
| Transfer | ✅ | transferBedApi |
| Release | ⚠️ | releaseBedApi; does **not** set Cleaning in FE |
| Cleaning | ⚠️ | Status exists; “Make Vacant” → Available |
| Housekeeping role/UI | ❌ | None |
| List displays charge | ❌ | N/A |

### Where IPD Daily Bed Charge should be added (report only — not implemented)

| Item | Recommendation |
| ---- | -------------- |
| Pages | `BedAllocationPage.tsx` create modal **and** edit modal; display on bed card/list/export |
| Role | Hospital Admin (`admin`) manages rate; Accountant/Billing consumes |
| Billing | `BillingPage.tsx` (and IPD invoice UI) should compute `dailyCharge × chargeableDays` |
| API | `createBedApi` / `updateBedApi` / `BedApiBed` currently lack charge fields — backend + frontend |

**Bed statuses in code (title case):** `Available` | `Occupied` | `Reserved` | `Cleaning` | `Maintenance`  
*(Not uppercase enums AVAILABLE/OCCUPIED/CLEANING — naming mismatch vs expected master flow.)*

---

# 13. Pharmacy Audit

| Expected step | Status |
| ------------- | ------ |
| Prescription | ⚠️ List/validate; doctor send is local-only |
| Stock Check | ✅ On prescriptions page |
| Batch | ⚠️ batch_number on medicines; no FEFO reserve |
| Expiry | ✅ Alerts; billing blocks expired |
| Reserve | ❌ |
| Dispense | ❌ as dedicated step (invoice stands in) |
| Stock Deduction | ⚠️ Via invoice / OUTWARD movements |
| Invoice | ✅ PharmacyBillingPage |
| Return | ⚠️ Inventory RETURN type only; no patient Rx return |

**Doctor → Pharmacy:** Create via API; “Send to Pharmacy” does **not** call API; pharmacy uses `listPrescriptionsApi` and maps `sent` → Approved. Pharmacy UI does not write dispensed/completed back to prescription.

**Mock fallbacks:** `src/modules/pharmacy/data/*` when no API token.

---

# 14. Laboratory Audit

| Expected step | Status |
| ------------- | ------ |
| Doctor Order | ✅ LabReportsPage → createLabOrderApi |
| Lab Order | ✅ Lab module pages |
| Sample Collection | ✅ |
| Processing | ✅ |
| Result entry | ✅ |
| Technician Verification | ❌ distinct step |
| Doctor Verification | ⚠️ Report approve/reject (single stage) |
| Report | ✅ |
| Patient Notification | ❌ demo-only share (auto Delivered) |

**Hybrid:** API when authenticated; else `src/modules/lab/data/mockData.ts` + localStorage.

---

# 15. Radiology Audit

| Item | Finding |
| ---- | ------- |
| Dedicated module | ❌ None |
| Role | ❌ Not in VALID_ROLES |
| Pages | ❌ None |
| Substitute | Lab sample types X-Ray/MRI/CT; MedicalRecords document types; LabContext radiology-named tests |
| Required | New radiology workflow pages + role OR explicit product decision to keep imaging inside Lab |

---

# 16. Emergency Audit

| Step | Status |
| ---- | ------ |
| Emergency Arrival / Fast Registration | ❌ (normal PatientsPage only) |
| Triage / ESI 1–5 | ❌ |
| Emergency Queue | ❌ |
| Doctor / Treatment | ❌ ED-specific |
| ADMIT / REFER / DISCHARGE | ❌ ED-specific |

**Present only as:** appointment type `Emergency`, bed/room type `Emergency`, patient emergency contact fields, AI “triage” marketing/assistants — **not** an ED clinical workflow.

---

# 17. Billing Audit

| Charge concept | UI support |
| -------------- | ---------- |
| OPD / Consultation | ✅ (consultation / appointment-linked) |
| IPD named type | ❌ |
| Bed / Room Rent | ⚠️ Manual `Room Rent` line — **not** auto daily × days |
| Doctor charges | ⚠️ Via Consultation lines |
| Lab | ✅ |
| Pharmacy | ✅ (+ pharmacy invoices) |
| Procedure / Surgery | ⚠️ Surgery item type |
| Discount | ✅ |
| Insurance | ❌ (mock InsurancePage unreachable) |
| Advance | ❌ |
| Refund | ✅ |
| Outstanding | ✅ |
| Final invoice | ✅ |

**Bed charge formula `Daily Charge × Chargeable Days`:** ❌ Not represented.  
**Page requiring change:** `src/pages/BillingPage.tsx` (primary); bed rate source: `src/pages/BedAllocationPage.tsx`.

Reception billing is consultation-fee oriented (`ReceptionBillingPage.tsx`), not full IPD aggregation.

---

# 18. Discharge Audit

| Step | Status | Notes |
| ---- | ------ | ----- |
| Doctor initiates discharge | ❌ | |
| Discharge Summary | ⚠️ | Document type on Medical Records only |
| Billing Clearance | ❌ | |
| Payment Clearance | ❌ | |
| Pharmacy Clearance | ❌ | |
| Doctor Approval | ❌ | |
| DISCHARGE COMPLETE | ❌ | |
| BED → CLEANING | ❌ FE does not set on release | |
| Housekeeping | ❌ | |
| BED → AVAILABLE | ⚠️ Manual Make Vacant | |

**Only action:** Bed Allocation → Release → `releaseBedApi({ dischargeNotes: 'Patient released from bed' })`.

---

# 19. Navigation & RBAC Audit

### Role menus (`ROLE_NAV_ITEMS`)

| Role | Menu summary |
| ---- | ------------ |
| admin | Dashboard, Patients, Appointments, Doctors, Departments, Staff, Bed Allocation, Billing, Inventory, Reports, Notifications, Profile, Settings |
| doctor | Dashboard, Patients, Appointments, Prescriptions, Medical Records, Lab Reports, Reports, Notifications, Profile, Settings |
| nurse | Dashboard, Patients, Medications, Tasks, Lab, Communication, Shifts, Notifications, Profile, Settings (**no Vitals**) |
| reception | Dashboard, Patients, Appointments, Token Queue, Check-In, Basic Billing, Notifications, Profile, Settings |
| accountant | Dashboard, Billing, Pharmacy Billing, Expenses, Transactions, Reports, Notifications, Profile, Settings |
| pharmacy | Full pharmacy suite + notifications/profile/settings |
| lab | Full lab suite + notifications/profile/settings |

### Extra sections

- **AI modules:** admin | reception | doctor (Voice AI admin-only)
- **CMS:** admin | doctor | nurse

### Issues

| Issue | Severity |
| ----- | -------- |
| Missing consult / IPD / ED / radiology / housekeeping menus | Critical |
| `nurse-vitals` routed but not allowed | High |
| `insurance` routed but not allowed | Medium |
| Alias routes (`queue`, `check-in`, …) dead via ProtectedRoute | Medium |
| Hard gate: Token/Check-in pages Navigate away if role ≠ reception | Medium (by design, but blocks admin oversight) |
| Orphan pages without routes | Low |
| Patient portal largely disconnected from staff clinical APIs | High for patient journey continuity |

---

# 20. API Integration Audit

| Page | Service / API | Connected? | Notes |
| ---- | ------------- | ---------- | ----- |
| PatientsPage | `*PatientsApi` | ✅ | |
| AppointmentsPage | `*AppointmentsApi` | ✅ | Status mapping simplified |
| ConfirmVisitListPage | `getConfirmedVisitsApi` | ✅ | |
| TokenQueuePage | appointments + queue token APIs | ⚠️ | Call/status often localStorage |
| CheckInCheckOutPage | checkIn/Out APIs | ⚠️ | + mockVisits overrides |
| ReceptionBillingPage | receptionBillingService → billing APIs | ⚠️ | localStorage fallback |
| BillingPage | billing APIs | ✅ | |
| BedAllocationPage | bed/floor/room APIs | ✅ | No charge fields |
| PrescriptionManagementPage | prescription APIs | ⚠️ | Send-to-pharmacy local |
| MedicalRecordsPage | medical record APIs | ✅ | |
| LabReportsPage | lab APIs | ✅ | |
| Lab module | LabContext → lab APIs | ⚠️ | mockData fallback; share fake |
| Pharmacy module | PharmacyContext → pharmacy APIs | ⚠️ | data/* fallback |
| Nurse Medications | nurse prescription/schedule APIs | ✅ | |
| Nurse Tasks/Shifts/Comm/Lab | — | ❌ mock | |
| InsurancePage | — | ❌ mock | |
| Patient Portal | — | ❌ demo OTP/hospitals | |
| Voice AI | voiceAiApi | ⚠️ | + mock data |
| CMS ICU | icu* services | ✅ | |

Base URL: `VITE_API_BASE_URL` or `/api/v1` (dev) / `https://api-testing.nexacare360.com/api/v1`.  
Bed APIs use separate non-`/v1` client paths (`/floors`, `/rooms`, `/beds`).

---

# 21. Mock / Hardcoded Data Audit

| Area | Files / evidence |
| ---- | ---------------- |
| AppContext seeds | `demoPatients`, `demoAppointments` fallback, nurse station arrays, insurance claims, inventory, notifications |
| Reception | `src/modules/reception/data/mockTokens.ts`, `mockVisits.ts`; localStorage `reception_queue_tokens_today_v9` |
| Pharmacy | `src/modules/pharmacy/data/{medicines,prescriptions,invoices,suppliers,purchases,inventory,reports}.ts` |
| Lab | `src/modules/lab/data/mockData.ts`; share auto-Delivered; analytics TAT simulated |
| Nurse | `src/modules/nurse/data/index.ts`; AppContext labOrders from demos |
| Patient portal | `MOCK_VALID_PHONE` / `MOCK_VALID_OTP`; mock hospitals/profile data |
| Insurance page | In-component hardcoded claims |
| AI modules | `src/data/ai*.ts`, `voiceAiMockData.ts`, simulated WhatsApp/incoming call responses |
| CMS | `src/data/cms.ts` (where used as seed) |
| Prescription send | Local status flip without API |
| Lab processing attachments | Mock `#` URL |

Pages that are **primarily API** when token present but still have mock fallbacks: Pharmacy*, Lab*, Reception billing/token/check-in, some dashboards.

---

# 22. Missing Workflow Audit

### Critical

- Unified doctor consultation workspace + queue handoff (CALLED → IN_CONSULTATION → COMPLETE)
- Consistent appointment/visit/token status model
- Doctor → Pharmacy API send + dispense status write-back
- IPD Daily Bed Charge on bed create/edit + billing `daily × days`
- Formal IPD admission + discharge clearances
- Bed release → Cleaning → Housekeeping → Available chain

### Important

- Nurse vitals RBAC/nav fix
- Lab real patient notification / share API
- Separate tech verification step (if required by policy)
- Radiology module (or documented Lab-imaging scope)
- Emergency ESI triage workflow
- Advances in billing; OPD/IPD bill aggregation UX
- Duplicate patient prevention on registration
- Remove or register orphan pages; fix dead aliased routes

### Future / Optional

- Insurance / TPA (InsurancePage currently mock + unreachable)
- Super Admin role
- Dedicated Housekeeping & Radiology staff roles
- Full patient portal API integration (replace demo OTP)
- Extra AI pages not on routes (bed occupancy AI, claims AI, OCR, etc.)

---

# 23. Recommended Change Plan

### P0 — Critical

```text
Priority: P0
Module: Clinical
Page: New Consultation Workspace (+ Appointments/Queue wiring)
File: (new) + TokenQueuePage.tsx + AppointmentsPage.tsx
Role: Doctor, Reception
Required Change: Start consult from Called token; single clinical form; complete visit
Dependency: Appointment/token status APIs
Reason: Core lifecycle blocked without consult handoff

Priority: P0
Module: Reception
Page: Token Queue / Check-In
File: TokenQueuePage.tsx, CheckInCheckOutPage.tsx, tokenService.ts, checkInService.ts
Role: Reception
Required Change: Single status vocabulary; persist Call via API; reduce localStorage truth
Dependency: Backend queue status endpoints
Reason: Unreliable front-desk chain

Priority: P0
Module: Pharmacy
Page: Prescription Management
File: PrescriptionManagementPage.tsx
Role: Doctor
Required Change: Send-to-pharmacy must call update API
Dependency: updatePrescriptionApi
Reason: Pharmacy may never see “sent” state from UI action

Priority: P0
Module: Beds / Billing
Page: Bed Allocation + Billing
File: BedAllocationPage.tsx, BillingPage.tsx, api.d.ts/api.js types
Role: Admin, Accountant
Required Change: IPD Daily Bed Charge field; bill = rate × days
Dependency: Backend bed charge fields
Reason: Explicit product requirement; IPD revenue incorrect without it

Priority: P0
Module: IPD
Page: Admission + Discharge (new)
File: (new pages) + BedAllocationPage release flow
Role: Doctor, Admin, Accountant, Pharmacy
Required Change: Admit from consult; discharge clearances; set Cleaning on complete
Dependency: Admission/discharge APIs
Reason: IPD journey missing
```

### P1 — High

```text
Priority: P1
Module: Nurse
Page: Nurse Vitals
File: useRoleNav.ts, ProtectedRoute (parity)
Role: Nurse
Required Change: Add nurse-vitals to ROLE_NAV_ITEMS
Dependency: none
Reason: Page unreachable

Priority: P1
Module: Lab
Page: Result Sharing
File: LabContext.tsx, LabResultSharingPage.tsx
Role: Lab
Required Change: Real notify API; patient portal delivery
Dependency: Notify endpoints
Reason: Demo-only notification

Priority: P1
Module: Registration
Page: Patients
File: PatientsPage.tsx
Role: Reception, Admin
Required Change: Duplicate patient detection
Dependency: search/filter APIs
Reason: Data integrity

Priority: P1
Module: Pharmacy
Page: Prescriptions / Billing
File: PharmacyPrescriptionsPage.tsx, PharmacyContext.tsx
Role: Pharmacy
Required Change: Dispense step + Rx status Completed; patient returns
Dependency: Prescription + inventory APIs
Reason: Incomplete pharmacy lifecycle

Priority: P1
Module: Navigation/RBAC
Page: —
File: ProtectedRoute.tsx, useRoleNav.ts, routes/index.tsx
Role: All
Required Change: Fix dead aliases; insurance nav decision; admin bed access for clinical roles if needed
Dependency: none
Reason: Reachability bugs
```

### P2 — Medium

```text
Priority: P2
Module: Emergency
Page: Emergency Triage (new)
File: (new)
Role: Reception, Doctor, Nurse
Required Change: Fast reg + ESI + ED queue
Dependency: ED APIs
Reason: Emergency type alone insufficient

Priority: P2
Module: Radiology
Page: Radiology suite (new)
File: (new)
Role: Radiology + Doctor
Required Change: Separate from Lab or formalize Lab-imaging
Dependency: Radiology APIs
Reason: No dedicated flow

Priority: P2
Module: Nurse
Page: Tasks, Shifts, Communication, Lab
File: nurse pages + data
Role: Nurse
Required Change: Replace mocks with APIs
Dependency: Nurse backend endpoints
Reason: Station mostly demo
```

### P3 — Future

```text
Priority: P3
Module: Insurance/TPA
Page: InsurancePage
File: InsurancePage.tsx
Role: Accountant, Admin
Required Change: Real claims API + nav entry
Dependency: Insurance APIs
Reason: Optional financial module

Priority: P3
Module: Patient Portal
Page: /patient/*
File: PatientPortalContext.tsx
Role: Patient
Required Change: Real OTP/hospitals/records APIs
Dependency: Patient portal backend
Reason: Demo credentials today

Priority: P3
Module: AI
Page: Unrouted AI pages
File: src/pages/ai/*, AIAppointmentAssistantPage.tsx
Role: Admin+
Required Change: Route or remove
Dependency: AI services
Reason: Dead code surface
```

---

# 24. Final Patient Journey Validation

```text
Registration          ⚠️ PARTIAL   PatientsPage API CRUD; no duplicate guard
→ Appointment         ⚠️ PARTIAL   Book/list/cancel/reschedule; status model simplified
→ Check-in            ⚠️ PARTIAL   Reception check-in + local overrides
→ Queue               ⚠️ PARTIAL   Reception token queue; Call local-only
→ Consultation        🔴 BLOCKED   No workspace; doctor not linked to queue
→ OPD / Admission     ⚠️ / ❌      OPD implied; Admission missing (bed allocate ≠ admission)
→ Bed                 ⚠️ PARTIAL   Allocate/release OK; no daily charge; Cleaning weak
→ Treatment           ❌ MISSING   No IPD treatment chart
→ Billing             ⚠️ PARTIAL   OPD-ish billing works; IPD bed auto-charge missing
→ Discharge           ❌ MISSING   Only bed release
→ Bed Cleaning        ⚠️ PARTIAL   Status only; no housekeeping
→ Bed Available       ⚠️ PARTIAL   Manual Make Vacant
```

**Can the complete patient journey be followed from the frontend today?**  
**No.** A receptionist can register, book, check in, and manage a token queue; a doctor can write prescriptions/records/labs separately; an admin can allocate a bed; an accountant can bill manually. The **connected clinical + IPD + discharge** journey is not implementable as a continuous UI path.

---

# 25. Final Verdict

1. **Is the frontend architecture correct?**  
   **Fundamentally yes as a modular HMS shell** (role routes, contexts, central API). **Workflow architecture is incomplete** — clinical and IPD lifecycles are not modeled as first-class flows.

2. **Is the complete flow implemented?**  
   **No.** Estimate **~45–55%** of the master journey; strongest in master data, appointments, pharmacy catalog, lab ops, bed geometry.

3. **Which pages are missing?**  
   Consultation workspace; IPD admission list/form; IPD treatment chart; discharge clearances; housekeeping queue; emergency ESI triage; radiology suite; pharmacy dispense/returns desk (as first-class steps).

4. **Which existing pages need changes?**  
   Appointments, Token Queue, Check-In, Prescription Management (send API), Bed Allocation (daily charge + Cleaning), Billing (auto bed charges), Lab Result Sharing, Patients (duplicates), Nurse nav for vitals, ProtectedRoute/nav parity.

5. **Which roles need changes?**  
   Doctor (queue + consult + admit/discharge); Reception (status unification); Nurse (vitals nav + real IPD); Pharmacy (dispense write-back); Lab (notify); Admin (bed charges); Accountant (IPD billing). **Add** Radiology and Housekeeping (and optionally Super Admin). Map Billing Staff → existing `accountant`.

6. **Which APIs are missing from frontend?**  
   Consultation episode APIs; admission/discharge clearance APIs; bed daily charge fields; queue Call persistence; prescription send/dispense status updates; lab share/notify; radiology; ED triage; housekeeping; advances/insurance (future); patient portal real auth.

7. **Which pages contain mock/hardcoded data?**  
   Patient portal; Insurance; Nurse tasks/shifts/communication/lab; Lab/Pharmacy/Reception fallbacks; AI datasets; AppContext demos; Lab share demo; Prescription send local flip.

8. **Critical blockers?**  
   No doctor consult-from-queue path; fragmented statuses; pharmacy send without API; no IPD admission/discharge; no bed daily charge; no housekeeping completion loop.

9. **What should be changed first (P0)?**  
   (1) Consultation workspace + queue handoff, (2) unify appointment/token/visit statuses, (3) prescription send API, (4) bed daily charge + billing formula, (5) admission + discharge skeleton with Cleaning transition.

10. **What can be implemented later (P3)?**  
    Insurance/TPA, Super Admin, full patient portal backend, unused AI page routing, advanced radiology if imaging remains in Lab short-term.

---

## Appendix A — Role mapping (expected vs actual)

| Expected audit role | Actual frontend role |
| ------------------- | -------------------- |
| Super Admin | ❌ Missing (unknown API roles → admin) |
| Hospital Admin | `admin` |
| Doctor | `doctor` |
| Receptionist | `reception` |
| Nurse | `nurse` |
| Pharmacist | `pharmacy` |
| Lab Technician | `lab` |
| Radiology Technician / Radiologist | ❌ Missing |
| Billing Staff | `accountant` |
| Housekeeping | ❌ Missing |

## Appendix B — Key source files inspected

- `src/routes/index.tsx`, `src/routes/ProtectedRoute.tsx`
- `src/hooks/useRoleNav.ts`, `src/data/roles.ts`
- `src/context/AppContext.tsx`
- `src/api/api.js`, `src/api/api.d.ts`
- `src/pages/PatientsPage.tsx`, `AppointmentsPage.tsx`, `BedAllocationPage.tsx`, `BillingPage.tsx`, `PrescriptionManagementPage.tsx`, `MedicalRecordsPage.tsx`, `LabReportsPage.tsx`, `InsurancePage.tsx`
- `src/modules/reception/**`, `pharmacy/**`, `lab/**`, `nurse/**`, `patient/**`
- `src/components/layout/Sidebar.tsx`, dashboards, `BookAppointmentModal.tsx`

---

*End of audit report. No application code was modified; this file is the sole deliverable.*
