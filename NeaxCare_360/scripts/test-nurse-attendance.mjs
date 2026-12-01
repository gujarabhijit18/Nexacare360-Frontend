import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseClockTimeToMinutes,
  formatDurationMinutes,
  computeWorkHoursSummary,
  evaluateAttendanceTimingFlags,
} from '../src/modules/nurse/services/nurseAttendanceRules.ts';

test('parseClockTimeToMinutes parses 12h, 24h, and invalid strings', () => {
  assert.equal(parseClockTimeToMinutes('07:13 AM'), 7 * 60 + 13);
  assert.equal(parseClockTimeToMinutes('12:00 PM'), 12 * 60);
  assert.equal(parseClockTimeToMinutes('08:00 PM'), 20 * 60);
  assert.equal(parseClockTimeToMinutes('20:15:00'), 20 * 60 + 15);
  assert.equal(parseClockTimeToMinutes('12:15 AM'), 15);
  assert.equal(parseClockTimeToMinutes('—'), null);
});

test('computeWorkHoursSummary handles completed, overnight, live, and unchecked states', () => {
  assert.deepEqual(
    computeWorkHoursSummary({ checkIn: '—', checkOut: null, nowMinutes: 800 }),
    { minutes: null, formatted: '—', isLive: false }
  );

  assert.deepEqual(
    computeWorkHoursSummary({ checkIn: '08:00 AM', checkOut: '04:05 PM', nowMinutes: 1000 }),
    { minutes: 485, formatted: '8h 05m', isLive: false }
  );

  assert.deepEqual(
    computeWorkHoursSummary({ checkIn: '10:00 PM', checkOut: '06:00 AM', nowMinutes: 500 }),
    { minutes: 480, formatted: '8h 00m', isLive: false }
  );

  assert.deepEqual(
    computeWorkHoursSummary({ checkIn: '07:13 AM', checkOut: null, nowMinutes: 13 * 60 + 17 }),
    { minutes: 364, formatted: '6h 04m', isLive: true }
  );
});

test('evaluateAttendanceTimingFlags detects Early Login, Late Login, On-Time Login, and Early Logout', () => {
  const earlyIn = evaluateAttendanceTimingFlags({
    checkIn: '07:13 AM',
    checkOut: null,
    dutyStart: '12:00 PM',
    dutyEnd: '08:00 PM',
    status: 'Present',
  });
  assert.equal(earlyIn.loginTag.kind, 'early');
  assert.equal(earlyIn.loginTag.label, 'Early Login');
  assert.equal(earlyIn.loginTag.detail, '4h 47m early');
  assert.equal(earlyIn.logoutTag.kind, 'in_progress');

  const lateAndEarlyOut = evaluateAttendanceTimingFlags({
    checkIn: '12:30 PM',
    checkOut: '06:30 PM',
    dutyStart: '12:00 PM',
    dutyEnd: '08:00 PM',
    status: 'Early Departure',
  });
  assert.equal(lateAndEarlyOut.loginTag.kind, 'late');
  assert.equal(lateAndEarlyOut.loginTag.label, 'Late Login');
  assert.equal(lateAndEarlyOut.loginTag.detail, '30m late');
  assert.equal(lateAndEarlyOut.logoutTag.kind, 'early');
  assert.equal(lateAndEarlyOut.logoutTag.label, 'Early Logout');
  assert.equal(lateAndEarlyOut.logoutTag.detail, '1h 30m early');

  const onTime = evaluateAttendanceTimingFlags({
    checkIn: '12:05 PM',
    checkOut: '08:05 PM',
    dutyStart: '12:00 PM',
    dutyEnd: '08:00 PM',
    status: 'Completed',
  });
  assert.equal(onTime.loginTag.kind, 'on_time');
  assert.equal(onTime.loginTag.label, 'On-Time Login');
  assert.equal(onTime.logoutTag.kind, 'on_time');
  assert.equal(onTime.logoutTag.label, 'On-Time Logout');

  const noScheduleFallback = evaluateAttendanceTimingFlags({
    checkIn: '07:13 AM',
    checkOut: '11:00 AM',
    status: 'Early Departure',
    notes: 'Early arrival by 4h [Early departure by 20m]',
  });
  assert.equal(noScheduleFallback.loginTag.kind, 'early');
  assert.equal(noScheduleFallback.logoutTag.kind, 'early');
  assert.equal(formatDurationMinutes(45), '45m');
});
