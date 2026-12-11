import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMedicationLogsQueryParams,
  unwrapMedicationLogDetail,
  normalizeMedicationLogRecord,
  formatMedicationLogStatus,
  matchesMedicationLogFilters,
  sortMedicationLogsDesc,
  formatMedicationFrequencyPattern,
  deriveTimeSlotsFromFrequency,
} from '../src/modules/nurse/services/nurseMedicationLogRules.ts';

test('buildMedicationLogsQueryParams maps UI status and trims search cleanly', () => {
  assert.deepEqual(
    buildMedicationLogsQueryParams({ status: 'All', search: '   ' }),
    {}
  );

  assert.deepEqual(
    buildMedicationLogsQueryParams({
      status: 'Given',
      search: '  ramipril  ',
      nurseId: 13,
      patientId: '32',
    }),
    {
      status: 'Administered',
      search: 'ramipril',
      nurse_id: 13,
      patient_id: 32,
    }
  );

  assert.deepEqual(
    buildMedicationLogsQueryParams({ status: 'Deleted', search: 'cancelled' }),
    { status: 'Deleted', search: 'cancelled' }
  );
});

test('unwrapMedicationLogDetail and normalizeMedicationLogRecord preserve Swagger fields', () => {
  const response = {
    success: true,
    data: {
      id: 42,
      prescription_id: 11,
      nurse_id: 13,
      nurse_name: 'test nurse',
      status: 'Deleted',
      time_of_day_slot: 'Morning',
      notes: 'after meal at night',
      timestamp: '2026-11-30T15:45:00+05:30',
      created_at: '2026-11-30T15:45:01+05:30',
      cancellation_reason: 'Entered on wrong slot',
      cancelled_by: 13,
      cancelled_by_name: 'test nurse',
      cancelled_at: '2026-11-30T16:00:00+05:30',
      medicine_name: 'Ramipril 5mg Capsule',
      dosage: '5mg',
      frequency: 'Once Daily (OD)',
      patient_id: 32,
      patient_name: 'Rahul Deshpande',
      doctor_id: 7,
      doctor_name: 'Dr. test doctor',
      meal_timing: 'after_food',
      special_instructions: 'Monitor BP before dosing',
    },
  };

  const unwrapped = unwrapMedicationLogDetail(response);
  const normalized = normalizeMedicationLogRecord(unwrapped);

  assert.equal(normalized.id, 42);
  assert.equal(normalized.log_id, 42);
  assert.equal(normalized.prescription_id, 11);
  assert.equal(normalized.patient_name, 'Rahul Deshpande');
  assert.equal(normalized.doctor_name, 'Dr. test doctor');
  assert.equal(normalized.cancellation_reason, 'Entered on wrong slot');
  assert.equal(normalized.cancelled_by_name, 'test nurse');
  assert.equal(normalized.special_instructions, 'Monitor BP before dosing');
});

test('formatMedicationLogStatus formats Given, Missed, Deleted labels cleanly', () => {
  assert.equal(formatMedicationLogStatus('Administered'), 'Given');
  assert.equal(formatMedicationLogStatus('given'), 'Given');
  assert.equal(formatMedicationLogStatus('Missed'), 'Missed');
  assert.equal(formatMedicationLogStatus('Deleted'), 'Deleted');
  assert.equal(formatMedicationLogStatus('cancelled'), 'Deleted');
});

test('matchesMedicationLogFilters filters by status, doctor, and search across log fields', () => {
  const activeGiven = {
    id: 5,
    prescription_id: 9,
    patient_id: 32,
    patient_name: 'Rahul Deshpande',
    doctor_id: 4,
    doctor_name: 'Dr. test doctor',
    nurse_name: 'test nurse',
    medicine_name: 'Ramipril 5mg Capsule',
    dosage: '5mg',
    status: 'Administered',
    notes: 'after meal at night',
  };

  const deletedLog = {
    ...activeGiven,
    id: 6,
    status: 'Deleted',
    cancelled_at: '2026-12-01T09:00:00Z',
    cancellation_reason: 'Duplicate entry',
  };

  assert.equal(
    matchesMedicationLogFilters(activeGiven, { status: 'Administered', search: 'rahul', doctorFilter: '4' }),
    true
  );
  assert.equal(
    matchesMedicationLogFilters(activeGiven, { status: 'Missed', search: '', doctorFilter: 'All' }),
    false
  );
  assert.equal(
    matchesMedicationLogFilters(deletedLog, { status: 'Administered', search: '', doctorFilter: 'All' }),
    false
  );
  assert.equal(
    matchesMedicationLogFilters(deletedLog, { status: 'Deleted', search: 'duplicate', doctorFilter: 'All' }),
    true
  );
});

test('sortMedicationLogsDesc orders newest timestamp and highest id first', () => {
  const sorted = sortMedicationLogsDesc([
    { id: 1, timestamp: '2026-11-30T10:00:00Z' },
    { id: 4, timestamp: '2026-12-01T08:00:00Z' },
    { id: 3, timestamp: '2026-12-01T08:00:00Z' },
  ]);
  assert.deepEqual(sorted.map((x) => x.id), [4, 3, 1]);
});

test('formatMedicationFrequencyPattern normalizes frequencies and time_of_day slots to X-X-X format', () => {
  assert.equal(formatMedicationFrequencyPattern('0-0-1'), '0-0-1');
  assert.equal(formatMedicationFrequencyPattern('1 - 0 - 1'), '1-0-1');
  assert.equal(formatMedicationFrequencyPattern('1-1'), '1-0-1');
  assert.equal(formatMedicationFrequencyPattern('Once Daily', ['Night']), '0-0-1');
  assert.equal(formatMedicationFrequencyPattern('Once Daily', ['Afternoon']), '0-1-0');
  assert.equal(formatMedicationFrequencyPattern('Twice Daily', ['Morning', 'Night']), '1-0-1');
  assert.equal(formatMedicationFrequencyPattern('Twice Daily (BD)'), '1-0-1');
  assert.equal(formatMedicationFrequencyPattern('Three Times Daily (TDS)'), '1-1-1');
  assert.equal(formatMedicationFrequencyPattern('4 Times Daily (Q6H)'), '1-1-1-1');
  assert.equal(formatMedicationFrequencyPattern('Once Daily (OD)'), '1-0-0');
  assert.equal(formatMedicationFrequencyPattern('HS'), '0-0-1');
});

test('deriveTimeSlotsFromFrequency derives time slots from numeric and text frequencies', () => {
  assert.deepEqual(deriveTimeSlotsFromFrequency('0-0-1'), ['Night']);
  assert.deepEqual(deriveTimeSlotsFromFrequency('0-1-0'), ['Afternoon']);
  assert.deepEqual(deriveTimeSlotsFromFrequency('1-0-1'), ['Morning', 'Night']);
  assert.deepEqual(deriveTimeSlotsFromFrequency('1-1-1'), ['Morning', 'Afternoon', 'Night']);
  assert.deepEqual(deriveTimeSlotsFromFrequency('1-1-1-1'), ['Morning', 'Afternoon', 'Evening', 'Night']);
  assert.deepEqual(deriveTimeSlotsFromFrequency('Twice Daily'), ['Morning', 'Night']);
});
