import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canViewVisitTracking,
  cleanVisitNotes,
  normalizeVisitTrackingDetail,
  computeVisitDuration,
  buildVisitTrackingSteps,
  deriveVisitStatus,
} from '../src/modules/reception/services/visitTrackingRules.ts';

test('canViewVisitTracking returns true only after check-in or check-out/completed', () => {
  assert.equal(canViewVisitTracking('Checked In'), true);
  assert.equal(canViewVisitTracking('In Consultation'), true);
  assert.equal(canViewVisitTracking('Checked Out'), true);
  assert.equal(canViewVisitTracking('Completed'), true);
  assert.equal(canViewVisitTracking('checked_in'), true);
  assert.equal(canViewVisitTracking('checked_out'), true);

  assert.equal(canViewVisitTracking('Scheduled'), false);
  assert.equal(canViewVisitTracking('Confirmed'), false);
  assert.equal(canViewVisitTracking('Arrived'), false);
  assert.equal(canViewVisitTracking('Cancelled'), false);
  assert.equal(canViewVisitTracking(''), false);
});

test('cleanVisitNotes strips internal VISIT_STATUS prefix cleanly', () => {
  assert.equal(
    cleanVisitNotes('[VISIT_STATUS:Checked In] Patient arrived on time'),
    'Patient arrived on time'
  );
  assert.equal(cleanVisitNotes('[VISIT_STATUS:Completed]'), '');
  assert.equal(cleanVisitNotes(null), '');
});

test('normalizeVisitTrackingDetail merges live API fields onto VisitAppointment row', () => {
  const baseVisit = {
    appointmentId: '101',
    appointmentNumber: 'APT-20261201EB5A6E',
    patientId: '37',
    patientName: 'Aniket Kamble',
    doctorId: '12',
    doctorName: 'Dr. Avinash Bachuvar',
    appointmentDate: '2026-12-01',
    appointmentTime: '10:50:00',
    visitStatus: 'Completed',
  };

  const apiResponse = {
    data: {
      id: 101,
      appointment_number: 'APT-20261201EB5A6E',
      status: 'completed',
      check_in_time: '2026-12-01T10:42:00+05:30',
      check_out_time: '2026-12-01T11:18:00+05:30',
      queue_token: 'T-04',
      queue_status: 'COMPLETED',
      department_name: 'General Medicine',
      appointment_type: 'Consultation',
      symptoms: 'Fever and body ache',
      notes: '[VISIT_STATUS:Checked Out] Vitals reviewed',
      admission_status: 'Discharged',
      admission_number: 'ADM-20261201001',
    },
  };

  const detail = normalizeVisitTrackingDetail(baseVisit, apiResponse, {
    phone: '9876543210',
    email: 'aniket@example.com',
    code: 'PAT-20261201',
  });

  assert.equal(detail.visitStatus, 'Completed');
  assert.equal(detail.checkInTime, '2026-12-01T10:42:00+05:30');
  assert.equal(detail.checkOutTime, '2026-12-01T11:18:00+05:30');
  assert.equal(detail.queueToken, 'T-04');
  assert.equal(detail.departmentName, 'General Medicine');
  assert.equal(detail.symptoms, 'Fever and body ache');
  assert.equal(detail.notes, 'Vitals reviewed');
  assert.equal(detail.patientPhone, '9876543210');
  assert.equal(detail.patientCode, 'PAT-20261201');
  assert.equal(detail.admissionStatus, 'Discharged');
});

test('computeVisitDuration calculates completed and live elapsed durations accurately', () => {
  const completedDur = computeVisitDuration(
    '2026-12-01T10:42:00+05:30',
    '2026-12-01T11:18:00+05:30'
  );
  assert.deepEqual(completedDur, { minutes: 36, formatted: '36m', isLive: false });

  const inMs = new Date('2026-12-01T10:00:00+05:30').getTime();
  const liveDur = computeVisitDuration('2026-12-01T10:00:00+05:30', null, inMs + 95 * 60_000);
  assert.deepEqual(liveDur, { minutes: 95, formatted: '1h 35m', isLive: true });

  assert.deepEqual(computeVisitDuration(null, null), { minutes: null, formatted: '—', isLive: false });
});

test('buildVisitTrackingSteps produces accurate step states for Checked In and Completed visits', () => {
  const checkedInSteps = buildVisitTrackingSteps({
    appointmentId: '10',
    patientId: '20',
    patientName: 'Jayshree Sawala',
    doctorName: 'Dr. Chetan Patil',
    appointmentDate: '2026-12-01',
    appointmentTime: '11:10:00',
    visitStatus: 'Checked In',
    checkInTime: '2026-12-01T11:05:00+05:30',
    queueToken: 'T-08',
  });
  assert.equal(checkedInSteps[0].state, 'completed');
  assert.equal(checkedInSteps[1].state, 'current');
  assert.equal(checkedInSteps[2].state, 'current');
  assert.equal(checkedInSteps[3].state, 'upcoming');

  const completedSteps = buildVisitTrackingSteps({
    appointmentId: '10',
    patientId: '20',
    patientName: 'Jayshree Sawala',
    doctorName: 'Dr. Chetan Patil',
    appointmentDate: '2026-12-01',
    appointmentTime: '11:10:00',
    visitStatus: 'Completed',
    checkInTime: '2026-12-01T11:05:00+05:30',
    checkOutTime: '2026-12-01T11:45:00+05:30',
  });
  assert.equal(completedSteps.every((s) => s.state === 'completed'), true);
});

test('deriveVisitStatus keeps Checked Out separate from Completed when queue_status is COMPLETED', () => {
  assert.equal(
    deriveVisitStatus({
      apiStatus: 'Checked-Out',
      notes: '',
      doctorId: '12',
      rawItem: {
        appointment_status: 'Checked-Out',
        queue_status: 'COMPLETED',
        check_out_time: '2026-12-14T11:30:00+05:30',
      },
    }),
    'Checked Out'
  );

  assert.equal(
    deriveVisitStatus({
      apiStatus: '',
      notes: '',
      doctorId: '12',
      rawItem: {
        check_out_time: '2026-12-14T11:30:00+05:30',
        queue_status: 'COMPLETED',
      },
    }),
    'Checked Out'
  );

  assert.equal(
    deriveVisitStatus({
      apiStatus: 'Completed',
      notes: '',
      doctorId: '12',
      rawItem: {
        appointment_status: 'Completed',
        queue_status: 'COMPLETED',
        check_out_time: '2026-12-14T11:30:00+05:30',
      },
    }),
    'Completed'
  );

  assert.equal(
    deriveVisitStatus({
      apiStatus: 'Checked-Out',
      notes: '',
      doctorId: '12',
      rawItem: {
        appointment_status: 'Checked-Out',
        queue_status: 'COMPLETED',
        check_out_time: '2026-12-14T11:30:00+05:30',
      },
      localFlags: { completed: true },
    }),
    'Completed'
  );
});

test('normalizeVisitTrackingDetail keeps Checked Out when backend returns Checked-Out and queue_status COMPLETED', () => {
  const detail = normalizeVisitTrackingDetail(
    {
      appointmentId: '101',
      patientId: '37',
      patientName: 'Aniket Kamble',
      doctorName: 'Dr. Avinash Bachuvar',
      appointmentDate: '2026-12-14',
      appointmentTime: '10:50:00',
      visitStatus: 'Completed',
    },
    {
      data: {
        id: 101,
        appointment_status: 'Checked-Out',
        queue_status: 'COMPLETED',
        check_in_time: '2026-12-14T10:42:00+05:30',
        check_out_time: '2026-12-14T11:18:00+05:30',
      },
    }
  );
  assert.equal(detail.visitStatus, 'Checked Out');
});
