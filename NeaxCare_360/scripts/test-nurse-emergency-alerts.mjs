import test from 'node:test';
import assert from 'node:assert/strict';

import {
  extractDoctorNameFromAlertMessage,
  extractNurseNameFromAlertMessage,
  extractPatientNameFromAlertMessage,
  filterRecordsByAssignedPatients,
  formatCleanDoctorDisplayName,
  isPatientActiveForAlert,
  isPlaceholderPatientLabel,
  matchNurseNameFromListItem,
  resolveEmergencyAlertDoctorName,
  resolveEmergencyAlertPatientName,
} from '../src/modules/nurse/services/emergencyAlertDisplayRules.ts';

test('matchNurseNameFromListItem never collides nurse.user_id with staff.id', () => {
  // Staff #2 is Sanvi Patil (with no user_id on StaffResponse), while Nurse #2 has user_id=26
  const staffByUserId = new Map();
  const staffByCode = new Map([['STAFF001', 'Sanvi Patil']]);

  const nurseMissingName = { id: 2, nurse_code: 'NRS-2026002', user_id: 26 };
  // Should NOT return Sanvi Patil via user_id collision with staff.id; returns '' so GET /nurses/2 runs
  assert.equal(matchNurseNameFromListItem(nurseMissingName, staffByUserId, staffByCode), '');

  const nurseWithFullName = { id: 2, nurse_code: 'NRS-2026002', user_id: 26, full_name: 'Mrunali Rathod' };
  assert.equal(matchNurseNameFromListItem(nurseWithFullName, staffByUserId, staffByCode), 'Mrunali Rathod');

  const staffByStrictUserId = new Map([[26, 'Mrunali Rathod']]);
  assert.equal(matchNurseNameFromListItem(nurseMissingName, staffByStrictUserId, staffByCode), 'Mrunali Rathod');

  const nurseMatchedByCode = { id: 1, nurse_code: 'STAFF001', user_id: 99 };
  assert.equal(matchNurseNameFromListItem(nurseMatchedByCode, staffByUserId, staffByCode), 'Sanvi Patil');
});

test('resolveEmergencyAlertPatientName rejects placeholder IDs and resolves from hydrated/map/appt/message', () => {
  assert.equal(isPlaceholderPatientLabel('Patient #1'), true);
  assert.equal(isPlaceholderPatientLabel('PAT-1'), true);
  assert.equal(isPlaceholderPatientLabel('Sivanad Hindole'), false);

  const patientMap = new Map([[55, { dbId: 55, name: 'Sivanad Hindole', doctor: 'Dr. Avinash Bachuvar' }]]);
  const hydratedPatientsMap = new Map([[1, { dbId: 1, name: 'Harshal Sule', doctorId: 4 }]]);
  const appointmentsByIdMap = new Map([
    [10, { id: 10, patient_id: 9, patient_name: 'Durgesh Kadam', doctor_name: 'Pradip Singl' }],
  ]);

  // 1. Hydrated GET /patients/{id} overrides Patient #1 placeholder
  assert.equal(
    resolveEmergencyAlertPatientName({
      alert: { patient_id: 1, patient_name: 'Patient #1' },
      patientMap,
      hydratedPatientsMap,
    }),
    'Harshal Sule'
  );

  // 2. Direct patient_name from API
  assert.equal(
    resolveEmergencyAlertPatientName({
      alert: { patient_id: 1, patient_name: 'Rahul Deshpande' },
      patientMap,
      hydratedPatientsMap,
    }),
    'Rahul Deshpande'
  );

  // 3. Appointment fallback
  assert.equal(
    resolveEmergencyAlertPatientName({
      alert: { patient_id: 9, appointment_id: 10 },
      patientMap,
      appointmentsByIdMap,
    }),
    'Durgesh Kadam'
  );

  // 4. Message extraction fallback
  assert.equal(
    resolveEmergencyAlertPatientName({
      alert: {
        patient_id: 77,
        message:
          '[URGENT ATTN: Dr. Avinash Bachuvar] [Appt: #12] Emergency Alert for Sivanad Hindole (Ward-A): Severe SpO2 Desaturation (<85%). (Reported by: Test Nurse)',
      },
      patientMap,
    }),
    'Sivanad Hindole'
  );
});

test('resolveEmergencyAlertDoctorName resolves from doctor_name, doctor_id, appointment, patient, and alert message', () => {
  const doctorsMap = new Map([
    ['4', { id: 4, name: 'Dr. Avinash Bachuvar' }],
    ['9', { id: 9, name: 'Dr. Pradip Singl' }],
  ]);
  const appointmentsByIdMap = new Map([
    [101, { id: 101, patient_id: 1, doctor_id: 9 }],
  ]);
  const appointmentsByPatientMap = new Map([
    [22, [{ id: 205, patient_id: 22, doctor_name: 'Chetan Patil' }]],
  ]);
  const hydratedPatientsMap = new Map([
    [1, { dbId: 1, name: 'Harshal Sule', doctor: 'Avinash Bachuvar' }],
  ]);

  // 1. Direct doctor_name on alert
  assert.equal(
    resolveEmergencyAlertDoctorName({
      alert: { patient_id: 1, doctor_name: 'Avinash Bachuvar' },
      doctorsMap,
    }),
    'Dr. Avinash Bachuvar'
  );

  // 2. doctor_id on alert -> doctorsMap
  assert.equal(
    resolveEmergencyAlertDoctorName({
      alert: { patient_id: 1, doctor_id: 4 },
      doctorsMap,
    }),
    'Dr. Avinash Bachuvar'
  );

  // 3. Linked appointment -> doctor_id
  assert.equal(
    resolveEmergencyAlertDoctorName({
      alert: { patient_id: 1, appointment_id: 101 },
      appointmentsByIdMap,
      doctorsMap,
    }),
    'Dr. Pradip Singl'
  );

  // 4. Patient's appointment list when alert.appointment_id is null
  assert.equal(
    resolveEmergencyAlertDoctorName({
      alert: { patient_id: 22, appointment_id: null },
      appointmentsByPatientMap,
      doctorsMap,
    }),
    'Dr. Chetan Patil'
  );

  // 5. Hydrated patient record doctor
  assert.equal(
    resolveEmergencyAlertDoctorName({
      alert: { patient_id: 1 },
      hydratedPatientsMap,
      doctorsMap,
    }),
    'Dr. Avinash Bachuvar'
  );

  // 6. Alert message fallback ([CODE BLUE - ATTN: ...]) + nurse extractor
  const msg =
    '[CODE BLUE - ATTN: Dr. Pradip Singl] Emergency Code Blue triggered by Test Nurse for Harshal Sule (ID: #1, Ward-A).';
  assert.equal(extractDoctorNameFromAlertMessage(msg), 'Dr. Pradip Singl');
  assert.equal(extractNurseNameFromAlertMessage(msg), 'Test Nurse');
  assert.equal(extractPatientNameFromAlertMessage(msg), 'Harshal Sule');
});

test('formatCleanDoctorDisplayName deduplicates Dr. prefixes without mangling names like Drew', () => {
  assert.equal(formatCleanDoctorDisplayName('Dr.Avinash Bachuvar'), 'Dr. Avinash Bachuvar');
  assert.equal(formatCleanDoctorDisplayName('Dr. Dr.Avinash Bachuvar'), 'Dr. Avinash Bachuvar');
  assert.equal(formatCleanDoctorDisplayName('Dr. Dr. Avinash Bachuvar'), 'Dr. Avinash Bachuvar');
  assert.equal(formatCleanDoctorDisplayName('Dr Avinash Bachuvar'), 'Dr. Avinash Bachuvar');
  assert.equal(formatCleanDoctorDisplayName('Avinash Bachuvar'), 'Dr. Avinash Bachuvar');
  assert.equal(formatCleanDoctorDisplayName('Drew Patel'), 'Dr. Drew Patel');
  assert.equal(formatCleanDoctorDisplayName('Dr. Physician'), '');
});

test('filterRecordsByAssignedPatients scopes to assigned patients while allowing shared multi-nurse visibility', () => {
  const assignedIds = new Set([50, 55]);
  const records = [
    { id: 1, patient_id: 50, nurse_id: 2, message: 'Update by nurse 2' },
    { id: 2, patient_id: 50, nurse_id: 7, message: 'Update by another assigned nurse 7' },
    { id: 3, patient_id: 99, nurse_id: 2, message: 'Unassigned hospital patient 99' },
    { id: 4, patient_id: '55', nurse_id: 9, message: 'String patient_id 55 from co-assigned nurse' },
    { id: 5, patient_id: null, nurse_id: 2, message: 'Missing patient id' },
  ];

  const scoped = filterRecordsByAssignedPatients(records, assignedIds);
  assert.deepEqual(
    scoped.map((r) => r.id),
    [1, 2, 4]
  );

  assert.deepEqual(filterRecordsByAssignedPatients(records, new Set()), []);
});

test('isPatientActiveForAlert excludes discharged and inactive patients while keeping active inpatients', () => {
  assert.equal(isPatientActiveForAlert({ id: 32, status: 'active', admission_status: 'Admitted' }), true);
  assert.equal(isPatientActiveForAlert({ id: 50, patient_status: 'admitted', assignment_status: 'active' }), true);
  assert.equal(isPatientActiveForAlert({ id: 36, status: 'Discharged' }), false);
  assert.equal(isPatientActiveForAlert({ id: 37, patient_status: 'discharged' }), false);
  assert.equal(isPatientActiveForAlert({ id: 38, admission_status: 'Discharged' }), false);
  assert.equal(isPatientActiveForAlert({ id: 39, assignment_status: 'completed' }), false);
  assert.equal(isPatientActiveForAlert({ id: 40, assignment_status: 'inactive' }), false);
  assert.equal(isPatientActiveForAlert({ id: 41, is_active: false }), false);
  assert.equal(isPatientActiveForAlert({ id: 42, is_discharged: true }), false);
  assert.equal(isPatientActiveForAlert({ id: 43, discharge_date: '2026-12-10' }), false);
  assert.equal(isPatientActiveForAlert({ id: 44, is_deleted: true }), false);
  assert.equal(isPatientActiveForAlert({ id: 45, admit_status: 'Discharged' }), false);
  assert.equal(isPatientActiveForAlert({ id: 46, patient: { status: 'Discharged' } }), false);
  assert.equal(
    isPatientActiveForAlert({
      id: 47,
      bed_history: [{ admitted_date: '2026-12-01', discharged_date: '2026-12-05' }],
    }),
    false
  );
  assert.equal(
    isPatientActiveForAlert({
      id: 48,
      bed_history: [
        { admitted_date: '2026-12-01', discharged_date: '2026-12-05' },
        { admitted_date: '2026-12-10', discharged_date: null },
      ],
    }),
    true
  );
  assert.equal(
    isPatientActiveForAlert({
      id: 49,
      bed_history: [{ admitted_date: '2026-12-01', discharged_date: '2026-12-05' }],
      bed_allocation: { bed_id: 5, bed_number: 'B-101' },
    }),
    true
  );
});
