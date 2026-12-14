import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deriveAppointmentStatus,
  getAppointmentJourneySteps,
  normalizeStatusToken,
} from '../src/modules/reception/services/tokenStatusRules.ts';

test('normalizeStatusToken normalizes hyphens, underscores, casing, and spaces', () => {
  assert.equal(normalizeStatusToken('Checked-Out'), 'checked out');
  assert.equal(normalizeStatusToken('CHECKED_OUT'), 'checked out');
  assert.equal(normalizeStatusToken('Checked   In'), 'checked in');
  assert.equal(normalizeStatusToken('COMPLETED'), 'completed');
});

test('deriveAppointmentStatus keeps Checked Out when queue_status is COMPLETED (Appt #37 regression)', () => {
  const resolved = deriveAppointmentStatus({
    appointmentStatus: 'Checked-Out',
    queueStatus: 'COMPLETED',
    checkInTime: '2026-11-26T10:50:49+05:30',
    checkOutTime: '2026-11-26T10:50:57+05:30',
    notes: 'Symptoms: Fever | Type: Consultation',
  });
  assert.equal(resolved, 'Checked Out');
});

test('deriveAppointmentStatus handles Completed, Checked In, Confirmed, Cancelled, Pending accurately', () => {
  assert.equal(
    deriveAppointmentStatus({ appointmentStatus: 'Completed', queueStatus: 'COMPLETED' }),
    'Completed'
  );
  assert.equal(
    deriveAppointmentStatus({ appointmentStatus: 'Checked-In', queueStatus: 'IN_CONSULTATION' }),
    'Checked In'
  );
  assert.equal(
    deriveAppointmentStatus({ appointmentStatus: 'Confirmed', queueStatus: 'WAITING' }),
    'Confirmed'
  );
  assert.equal(
    deriveAppointmentStatus({ appointmentStatus: 'Cancelled', queueStatus: 'CANCELLED' }),
    'Cancelled'
  );
  assert.equal(
    deriveAppointmentStatus({ appointmentStatus: 'scheduled', queueStatus: '' }),
    'Pending'
  );
});

test('deriveAppointmentStatus distinguishes localTokenCompleted vs localAppointmentCompleted on Checked-Out', () => {
  assert.equal(
    deriveAppointmentStatus({
      appointmentStatus: 'Checked-Out',
      queueStatus: 'COMPLETED',
      localCheckedOut: true,
      localTokenCompleted: true,
      localAppointmentCompleted: false,
    }),
    'Checked Out'
  );
  assert.equal(
    deriveAppointmentStatus({
      appointmentStatus: 'Checked-Out',
      queueStatus: 'COMPLETED',
      localCheckedOut: true,
      localTokenCompleted: true,
      localAppointmentCompleted: true,
    }),
    'Completed'
  );
});

test('getAppointmentJourneySteps lights up steps for all Checked-Out / Checked-In / Completed / Confirmed variants', () => {
  for (const checkedOutVariant of ['Checked-Out', 'checked_out', 'Checked Out', 'CHECKED-OUT']) {
    const steps = getAppointmentJourneySteps(checkedOutVariant);
    assert.deepEqual(steps, [
      { label: 'Confirmed', isDone: true },
      { label: 'Check-In', isDone: true },
      { label: 'Check-Out', isDone: true },
      { label: 'Complete', isDone: false },
    ]);
  }

  for (const checkedInVariant of ['Checked-In', 'checked_in', 'Checked In', 'In Consultation']) {
    const steps = getAppointmentJourneySteps(checkedInVariant);
    assert.deepEqual(steps, [
      { label: 'Confirmed', isDone: true },
      { label: 'Check-In', isDone: true },
      { label: 'Check-Out', isDone: false },
      { label: 'Complete', isDone: false },
    ]);
  }

  assert.deepEqual(getAppointmentJourneySteps('Completed'), [
    { label: 'Confirmed', isDone: true },
    { label: 'Check-In', isDone: true },
    { label: 'Check-Out', isDone: true },
    { label: 'Complete', isDone: true },
  ]);

  assert.deepEqual(getAppointmentJourneySteps('Confirmed'), [
    { label: 'Confirmed', isDone: true },
    { label: 'Check-In', isDone: false },
    { label: 'Check-Out', isDone: false },
    { label: 'Complete', isDone: false },
  ]);

  assert.deepEqual(getAppointmentJourneySteps('Pending'), [
    { label: 'Confirmed', isDone: false },
    { label: 'Check-In', isDone: false },
    { label: 'Check-Out', isDone: false },
    { label: 'Complete', isDone: false },
  ]);
});
