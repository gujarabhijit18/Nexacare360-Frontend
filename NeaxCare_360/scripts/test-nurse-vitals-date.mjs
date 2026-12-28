import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getLocalDateKey,
  extractVitalLocalDateKey,
  isVitalRecordedToday,
  buildTodayLatestVitalsMap,
  partitionVitalsByDay,
  getAbnormalVitalFlags,
} from '../src/modules/nurse/services/nurseVitalsDateRules.ts';

test('getLocalDateKey formats local YYYY-MM-DD', () => {
  const sample = new Date(2026, 11, 1, 17, 5, 0); // 01 Dec 2026
  assert.equal(getLocalDateKey(sample), '2026-12-01');
});

test('extractVitalLocalDateKey parses ISO, bare dates, SQL timestamps, and display fallback dates', () => {
  assert.equal(extractVitalLocalDateKey('2026-12-01T14:30:00+05:30'), '2026-12-01');
  assert.equal(extractVitalLocalDateKey('2026-11-30'), '2026-11-30');
  assert.equal(extractVitalLocalDateKey('2026-11-27 18:13:00'), '2026-11-27');
  assert.equal(extractVitalLocalDateKey(undefined, '27 Nov 2026'), '2026-11-27');
  assert.equal(extractVitalLocalDateKey('', ''), null);
});

test('isVitalRecordedToday distinguishes today vs past dates accurately', () => {
  const refNow = new Date(2026, 11, 1, 17, 0, 0); // 01 Dec 2026 17:00 local

  assert.equal(
    isVitalRecordedToday({ recordedAt: '2026-12-01 09:15:00', date: '01 Dec 2026' }, refNow),
    true
  );
  assert.equal(
    isVitalRecordedToday({ recordedAt: '2026-11-30 19:11:00', date: '30 Nov 2026' }, refNow),
    false
  );
  assert.equal(
    isVitalRecordedToday({ recordedAt: '2026-11-27 18:13:00', date: '27 Nov 2026' }, refNow),
    false
  );
});

test('buildTodayLatestVitalsMap excludes past-date vitals and picks latest reading for today', () => {
  const refNow = new Date(2026, 11, 1, 17, 0, 0); // 01 Dec 2026

  const vitals = [
    // Past date only for patient 37 (Harshal Sule -> should NOT show in today roster)
    { id: 1, patientId: 37, recordedAt: '2026-11-27 18:13:00', date: '27 Nov 2026', heartRate: 98 },
    // Past date only for patient 40 (Durgesh Kadam -> should NOT show in today roster)
    { id: 2, patientId: 40, recordedAt: '2026-11-30 19:11:00', date: '30 Nov 2026', heartRate: 55 },
    // Patient 32 has two readings today (09:00 and 15:30) and one yesterday
    { id: 3, patientId: 32, recordedAt: '2026-11-30 22:00:00', date: '30 Nov 2026', heartRate: 70 },
    { id: 4, patientId: 32, recordedAt: '2026-12-01 09:00:00', date: '01 Dec 2026', heartRate: 74 },
    { id: 5, patientId: 32, recordedAt: '2026-12-01 15:30:00', date: '01 Dec 2026', heartRate: 82 },
  ];

  const map = buildTodayLatestVitalsMap(vitals, refNow);

  assert.equal(map.has('37'), false);
  assert.equal(map.has('40'), false);
  assert.equal(map.has('32'), true);
  assert.equal(map.get('32')?.id, 5);
  assert.equal(map.get('32')?.heartRate, 82);
});

test('partitionVitalsByDay separates today vitals from historical past-date vitals', () => {
  const refNow = new Date(2026, 11, 1, 17, 0, 0); // 01 Dec 2026
  const vitals = [
    { id: 10, recordedAt: '2026-12-01 10:00:00', date: '01 Dec 2026' },
    { id: 11, recordedAt: '2026-11-30 19:11:00', date: '30 Nov 2026' },
    { id: 12, recordedAt: '2026-11-27 18:13:00', date: '27 Nov 2026' },
  ];

  const { todayVitals, pastVitals } = partitionVitalsByDay(vitals, refNow);
  assert.deepEqual(
    todayVitals.map((v) => v.id),
    [10]
  );
  assert.deepEqual(
    pastVitals.map((v) => v.id),
    [11, 12]
  );
});

test('getAbnormalVitalFlags identifies each out-of-range vital parameter accurately', () => {
  assert.deepEqual(
    getAbnormalVitalFlags({ temperatureC: 37.0, bloodPressure: '120/80', heartRate: 72, oxygenLevel: 98 }),
    { temperature: false, bloodPressure: false, heartRate: false, oxygenLevel: false, hasAny: false }
  );
  assert.deepEqual(
    getAbnormalVitalFlags({ temperatureC: 38.8, bloodPressure: '130/85', heartRate: 98, oxygenLevel: 96 }),
    { temperature: true, bloodPressure: false, heartRate: false, oxygenLevel: false, hasAny: true }
  );
  assert.deepEqual(
    getAbnormalVitalFlags({ temperatureC: 37.0, bloodPressure: '120/80', heartRate: 72, oxygenLevel: 94 }),
    { temperature: false, bloodPressure: false, heartRate: false, oxygenLevel: true, hasAny: true }
  );
  assert.deepEqual(
    getAbnormalVitalFlags({ temperatureC: 35.5, bloodPressure: '145/95', heartRate: 118, oxygenLevel: 89 }),
    { temperature: true, bloodPressure: true, heartRate: true, oxygenLevel: true, hasAny: true }
  );
});
