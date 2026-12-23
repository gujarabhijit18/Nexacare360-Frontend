import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseClockTimeToMinutes,
  formatDurationMinutes,
  parseWorkHoursDurationToMinutes,
  computeWorkHoursSummary,
  computeDailyTotalWorkHours,
  evaluateAttendanceTimingFlags,
  normalizeIsoDateString,
  formatMinutesToClock12h,
  classifyAttendanceRecordDate,
  canCheckInForToday,
  canCheckOutAttendanceRecord,
  evaluateAutoCheckOut,
  cleanAttendanceNotes,
  resolveAttendanceCheckStatus,
  buildNurseAttendanceQueryParams,
  filterAttendanceByDateRange,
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

test('parseWorkHoursDurationToMinutes parses backend HH:MM, HH:MM:SS, Xh Ym, and decimal hours', () => {
  assert.equal(parseWorkHoursDurationToMinutes('00:00'), 0);
  assert.equal(parseWorkHoursDurationToMinutes('08:30'), 510);
  assert.equal(parseWorkHoursDurationToMinutes('02:15:30'), 136);
  assert.equal(parseWorkHoursDurationToMinutes('1h 45m'), 105);
  assert.equal(parseWorkHoursDurationToMinutes('7.5'), 450);
  assert.equal(parseWorkHoursDurationToMinutes(2.5), 150);
  assert.equal(parseWorkHoursDurationToMinutes('—'), null);
  assert.equal(parseWorkHoursDurationToMinutes(null), null);
});

test('computeWorkHoursSummary integrates backend apiTotalWorkHours cleanly', () => {
  // Active session with "00:00" from backend uses live elapsed minutes
  const activeZeroApi = computeWorkHoursSummary({
    checkIn: '12:05 PM',
    checkOut: undefined,
    apiTotalWorkHours: '00:00',
    nowMinutes: 12 * 60 + 7,
  });
  assert.deepEqual(activeZeroApi, { minutes: 2, formatted: '2m', isLive: true });

  // Active session with positive backend hours prefers backend duration
  const activePositiveApi = computeWorkHoursSummary({
    checkIn: '09:00 AM',
    checkOut: undefined,
    apiTotalWorkHours: '03:20',
    nowMinutes: 12 * 60 + 10,
  });
  assert.deepEqual(activePositiveApi, { minutes: 200, formatted: '3h 20m', isLive: true });

  // Checked-out session with positive backend duration uses backend value
  const completedWithApi = computeWorkHoursSummary({
    checkIn: '09:00 AM',
    checkOut: '05:00 PM',
    apiTotalWorkHours: '07:45',
  });
  assert.deepEqual(completedWithApi, { minutes: 465, formatted: '7h 45m', isLive: false });

  // Checked-out session with "00:00" from backend falls back to check-in/check-out diff
  const completedZeroApi = computeWorkHoursSummary({
    checkIn: '09:00 AM',
    checkOut: '11:30 AM',
    apiTotalWorkHours: '00:00',
  });
  assert.deepEqual(completedZeroApi, { minutes: 150, formatted: '2h 30m', isLive: false });
});

test('computeDailyTotalWorkHours aggregates multiple attendance sessions for today', () => {
  const daily = computeDailyTotalWorkHours(
    [
      { checkIn: '08:00 AM', checkOut: '11:00 AM', totalWorkHours: '03:00' },
      { checkIn: '12:05 PM', checkOut: undefined, totalWorkHours: '00:00' },
    ],
    12 * 60 + 35
  );
  assert.equal(daily.minutes, 210);
  assert.equal(daily.formatted, '3h 30m');
  assert.equal(daily.isLive, true);
  assert.equal(daily.sessionCount, 2);
  assert.equal(daily.hasBackendSync, true);

  const empty = computeDailyTotalWorkHours([], 600);
  assert.deepEqual(empty, {
    minutes: null,
    formatted: '—',
    isLive: false,
    sessionCount: 0,
    hasBackendSync: false,
  });
});

test('normalizeIsoDateString, classifyAttendanceRecordDate, and canCheckOutAttendanceRecord block past dates', () => {
  assert.equal(normalizeIsoDateString('2026-12-08'), '2026-12-08');
  assert.equal(normalizeIsoDateString('2026-12-08T14:30:00Z'), '2026-12-08');
  assert.equal(normalizeIsoDateString('—'), null);
  assert.equal(normalizeIsoDateString('2026-02-31'), null);

  assert.equal(classifyAttendanceRecordDate('2026-12-08', '2026-12-09'), 'past');
  assert.equal(classifyAttendanceRecordDate('2026-12-09', '2026-12-09'), 'today');
  assert.equal(classifyAttendanceRecordDate('2026-12-10', '2026-12-09'), 'future');
  assert.equal(classifyAttendanceRecordDate('invalid', '2026-12-09'), 'invalid');

  const pastOpen = canCheckOutAttendanceRecord({
    recordDate: '2026-12-08',
    checkOut: undefined,
    todayIsoDate: '2026-12-09',
  });
  assert.equal(pastOpen.allowed, false);
  assert.equal(pastOpen.reason, 'past_date');

  const todayOpen = canCheckOutAttendanceRecord({
    recordDate: '2026-12-09',
    checkOut: undefined,
    todayIsoDate: '2026-12-09',
  });
  assert.equal(todayOpen.allowed, true);
  assert.equal(todayOpen.reason, 'ok');

  const todayClosed = canCheckOutAttendanceRecord({
    recordDate: '2026-12-09',
    checkOut: '05:00 PM',
    todayIsoDate: '2026-12-09',
  });
  assert.equal(todayClosed.allowed, false);
  assert.equal(todayClosed.reason, 'already_checked_out');

  const futureOpen = canCheckOutAttendanceRecord({
    recordDate: '2026-12-10',
    checkOut: undefined,
    todayIsoDate: '2026-12-09',
  });
  assert.equal(futureOpen.allowed, false);
  assert.equal(futureOpen.reason, 'future_date');

  const invalidOpen = canCheckOutAttendanceRecord({
    recordDate: '—',
    checkOut: undefined,
    todayIsoDate: '2026-12-09',
  });
  assert.equal(invalidOpen.allowed, false);
  assert.equal(invalidOpen.reason, 'invalid_date');
});

test('evaluateAutoCheckOut triggers at scheduled shift end or 11:59 PM fallback and skips past dates', () => {
  assert.equal(formatMinutesToClock12h(1020), '05:00 PM');
  assert.equal(formatMinutesToClock12h(1439), '11:59 PM');

  // Daytime shift (09:00 AM - 05:00 PM), checked in 09:05 AM: before 05:00 PM -> does not trigger
  const beforeEnd = evaluateAutoCheckOut({
    recordDate: '2026-12-09',
    checkIn: '09:05 AM',
    dutyStart: '09:00 AM',
    dutyEnd: '05:00 PM',
    todayIsoDate: '2026-12-09',
    nowMinutes: 16 * 60 + 59,
  });
  assert.equal(beforeEnd.shouldAutoCheckOut, false);
  assert.equal(beforeEnd.triggerAtMinutes, 1020);

  // At 05:00 PM -> triggers shift_ended
  const atEnd = evaluateAutoCheckOut({
    recordDate: '2026-12-09',
    checkIn: '09:05 AM',
    dutyStart: '09:00 AM',
    dutyEnd: '05:00 PM',
    todayIsoDate: '2026-12-09',
    nowMinutes: 17 * 60,
  });
  assert.equal(atEnd.shouldAutoCheckOut, true);
  assert.equal(atEnd.reason, 'shift_ended');
  assert.equal(atEnd.triggerAtMinutes, 1020);

  // Checked in after shift end (06:00 PM for 09:00 AM - 05:00 PM shift) -> waits until 11:59 PM
  const overtimeEarly = evaluateAutoCheckOut({
    recordDate: '2026-12-09',
    checkIn: '06:00 PM',
    dutyStart: '09:00 AM',
    dutyEnd: '05:00 PM',
    todayIsoDate: '2026-12-09',
    nowMinutes: 18 * 60 + 5,
  });
  assert.equal(overtimeEarly.shouldAutoCheckOut, false);
  assert.equal(overtimeEarly.triggerAtMinutes, 1439);

  const overtimeEod = evaluateAutoCheckOut({
    recordDate: '2026-12-09',
    checkIn: '06:00 PM',
    dutyStart: '09:00 AM',
    dutyEnd: '05:00 PM',
    todayIsoDate: '2026-12-09',
    nowMinutes: 23 * 60 + 59,
  });
  assert.equal(overtimeEod.shouldAutoCheckOut, true);
  assert.equal(overtimeEod.reason, 'end_of_day');

  // No scheduled shift -> only triggers at 11:59 PM
  const unscheduledDay = evaluateAutoCheckOut({
    recordDate: '2026-12-09',
    checkIn: '10:00 AM',
    dutyStart: null,
    dutyEnd: null,
    todayIsoDate: '2026-12-09',
    nowMinutes: 20 * 60,
  });
  assert.equal(unscheduledDay.shouldAutoCheckOut, false);
  assert.equal(unscheduledDay.triggerAtMinutes, 1439);

  const unscheduledEod = evaluateAutoCheckOut({
    recordDate: '2026-12-09',
    checkIn: '10:00 AM',
    dutyStart: null,
    dutyEnd: null,
    todayIsoDate: '2026-12-09',
    nowMinutes: 23 * 60 + 59,
  });
  assert.equal(unscheduledEod.shouldAutoCheckOut, true);
  assert.equal(unscheduledEod.reason, 'end_of_day');

  // Past date unclosed record -> never auto checks out
  const pastRecord = evaluateAutoCheckOut({
    recordDate: '2026-12-08',
    checkIn: '09:00 AM',
    dutyStart: '09:00 AM',
    dutyEnd: '05:00 PM',
    todayIsoDate: '2026-12-09',
    nowMinutes: 23 * 60 + 59,
  });
  assert.equal(pastRecord.shouldAutoCheckOut, false);
  assert.equal(pastRecord.reason, 'none');
});

test('canCheckInForToday blocks re-check-in after check-out or while already checked in', () => {
  const pastOnly = canCheckInForToday({
    records: [{ date: '2026-12-08', checkOut: '05:00 PM' }],
    todayIsoDate: '2026-12-09',
  });
  assert.equal(pastOnly.allowed, true);
  assert.equal(pastOnly.reason, 'ok');

  const alreadyOpen = canCheckInForToday({
    records: [{ date: '2026-12-09', checkOut: undefined }],
    todayIsoDate: '2026-12-09',
  });
  assert.equal(alreadyOpen.allowed, false);
  assert.equal(alreadyOpen.reason, 'already_checked_in');

  const alreadyCheckedOut = canCheckInForToday({
    records: [{ date: '2026-12-09', checkOut: '05:10 PM' }],
    todayIsoDate: '2026-12-09',
  });
  assert.equal(alreadyCheckedOut.allowed, false);
  assert.equal(alreadyCheckedOut.reason, 'already_completed_today');
});

test('cleanAttendanceNotes strips late check-in and scheduled shift boilerplate while preserving user notes', () => {
  assert.equal(
    cleanAttendanceNotes('Late check-in by 115m (Scheduled: 10:00 AM)'),
    ''
  );
  assert.equal(
    cleanAttendanceNotes('On-time check-in (Scheduled: 09:00 AM)'),
    ''
  );
  assert.equal(
    cleanAttendanceNotes('Morning ward duty [Late check-in by 115m (Scheduled: 10:00 AM)]'),
    'Morning ward duty'
  );
  assert.equal(cleanAttendanceNotes('ICU coverage'), 'ICU coverage');
  assert.equal(cleanAttendanceNotes('string'), '');
  assert.equal(cleanAttendanceNotes('  String  '), '');
  assert.equal(cleanAttendanceNotes('null'), '');
  assert.equal(cleanAttendanceNotes('undefined'), '');
  assert.equal(cleanAttendanceNotes('N/A'), '');
});

test('resolveAttendanceCheckStatus returns Checked Out, Checked In, or Absent based on punches', () => {
  assert.equal(
    resolveAttendanceCheckStatus({ checkIn: '09:00 AM', checkOut: '05:00 PM', status: 'Early Departure' }),
    'Checked Out'
  );
  assert.equal(
    resolveAttendanceCheckStatus({ checkIn: '10:37 AM', checkOut: null, status: 'Late' }),
    'Checked In'
  );
  assert.equal(
    resolveAttendanceCheckStatus({ checkIn: '—', checkOut: '—', status: 'Absent' }),
    'Absent'
  );
});

test('buildNurseAttendanceQueryParams builds Swagger GET /nurses/{nurse_id}/attendance date range params', () => {
  assert.deepEqual(
    buildNurseAttendanceQueryParams({
      page: 1,
      size: 20,
      start_date: '2026-12-01',
      end_date: '2026-12-16',
    }),
    {
      page: 1,
      size: 20,
      sort_by: 'attendance_date',
      sort_order: 'desc',
      start_date: '2026-12-01',
      end_date: '2026-12-16',
    }
  );

  assert.deepEqual(
    buildNurseAttendanceQueryParams({
      page: 2,
      size: 20,
      start_date: '',
      end_date: 'invalid-date',
    }),
    {
      page: 2,
      size: 20,
      sort_by: 'attendance_date',
      sort_order: 'desc',
    }
  );
});

test('filterAttendanceByDateRange filters inclusive start/end dates and rejects inverted ranges', () => {
  const rows = [
    { id: 1, date: '2026-12-01' },
    { id: 2, date: '2026-12-09' },
    { id: 3, date: '2026-12-15' },
    { id: 4, date: '2026-12-16' },
  ];

  assert.equal(filterAttendanceByDateRange(rows, {}).length, 4);
  assert.deepEqual(
    filterAttendanceByDateRange(rows, { startDate: '2026-12-09' }).map((r) => r.id),
    [2, 3, 4]
  );
  assert.deepEqual(
    filterAttendanceByDateRange(rows, { endDate: '2026-12-09' }).map((r) => r.id),
    [1, 2]
  );
  assert.deepEqual(
    filterAttendanceByDateRange(rows, { startDate: '2026-12-09', endDate: '2026-12-15' }).map((r) => r.id),
    [2, 3]
  );
  assert.deepEqual(
    filterAttendanceByDateRange(rows, { startDate: '2026-12-16', endDate: '2026-12-09' }),
    []
  );
});
