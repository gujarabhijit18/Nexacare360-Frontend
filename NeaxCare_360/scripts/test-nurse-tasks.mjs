import test from 'node:test';
import assert from 'node:assert/strict';

import {
  extractIsoDateOnly,
  isTaskDueDateOver,
  filterDailyActiveTasks,
  mergeTasksForHistory,
  isPlaceholderPatientName,
  extractPatientDisplayName,
  extractPatientRoom,
  enrichTaskWithPatientLookup,
  buildNurseDailyTasksQueryParams,
  extractNurseTaskCounts,
  cleanTaskDescription,
} from '../src/modules/nurse/services/nurseTaskRules.ts';

test('isTaskDueDateOver accurately detects past-due tasks vs today/future tasks', () => {
  const today = '2026-11-27';

  assert.equal(extractIsoDateOnly('2026-11-26T10:30:00Z'), '2026-11-26');
  assert.equal(extractIsoDateOnly(''), null);

  assert.equal(isTaskDueDateOver('2026-11-26', today), true);
  assert.equal(isTaskDueDateOver('2026-11-26T23:59:59Z', today), true);
  assert.equal(isTaskDueDateOver('2026-11-27', today), false);
  assert.equal(isTaskDueDateOver('2026-11-28', today), false);
  assert.equal(isTaskDueDateOver('', today), false);
  assert.equal(isTaskDueDateOver(null, today), false);
});

test('filterDailyActiveTasks moves past-due tasks out of Daily Tasks unless explicitDateFilter is set', () => {
  const today = '2026-11-27';
  const tasks = [
    { id: '1', dueDate: '2026-11-26', title: 'Yesterday overdue task' },
    { id: '2', dueDate: '2026-11-27', title: 'Today task' },
    { id: '3', dueDate: '2026-11-28', title: 'Upcoming task' },
  ];

  const dailyActive = filterDailyActiveTasks(tasks, { todayIso: today });
  assert.deepEqual(
    dailyActive.map((t) => t.id),
    ['2', '3']
  );

  // Explicit past-date filter should keep matching date items when selected in Advance Filter
  const explicitPast = filterDailyActiveTasks(tasks, {
    todayIso: today,
    explicitDateFilter: '2026-11-26',
  });
  assert.deepEqual(
    explicitPast.map((t) => t.id),
    ['1']
  );
});

test('mergeTasksForHistory combines all-tasks and daily tasks without duplicates', () => {
  const allAssigned = [
    { id: '1', dueDate: '2026-11-26', title: 'Past due task' },
    { id: '2', dueDate: '2026-11-27', title: 'Today task' },
  ];
  const daily = [
    { id: '2', dueDate: '2026-11-27', title: 'Today task duplicate' },
    { id: '3', dueDate: '2026-11-28', title: 'Future daily task' },
  ];

  const merged = mergeTasksForHistory(allAssigned, daily);
  assert.deepEqual(
    merged.map((t) => t.id),
    ['1', '2', '3']
  );
  assert.equal(merged[1].title, 'Today task');
});

test('extractPatientDisplayName, extractPatientRoom, and isPlaceholderPatientName handle backend patient shapes', () => {
  assert.equal(isPlaceholderPatientName('Patient #12'), true);
  assert.equal(isPlaceholderPatientName('—'), true);
  assert.equal(isPlaceholderPatientName(''), true);
  assert.equal(isPlaceholderPatientName('Rahul Deshpande'), false);

  assert.equal(
    extractPatientDisplayName({ id: 5, first_name: 'Rahul', last_name: 'Deshpande' }),
    'Rahul Deshpande'
  );
  assert.equal(
    extractPatientDisplayName({ id: 6, full_name: 'Sneha Joshi' }),
    'Sneha Joshi'
  );
  assert.equal(
    extractPatientDisplayName({ id: 7, name: 'Amit Kulkarni' }),
    'Amit Kulkarni'
  );
  assert.equal(
    extractPatientDisplayName({ id: 8, name: 'Patient #8' }),
    ''
  );
  assert.equal(
    extractPatientRoom({ bed_allocation: { bed_number: 'ICU-04' }, room: '201' }),
    'ICU-04'
  );
});

test('enrichTaskWithPatientLookup reactively replaces placeholder patientName and missing room', () => {
  const lookup = new Map([
    ['12', { name: 'Aarav Sharma', room: 'Ward-B2' }],
  ]);

  const enriched = enrichTaskWithPatientLookup(
    { id: '101', patientId: 12, patientName: 'Patient #12', room: '—' },
    lookup
  );
  assert.equal(enriched.patientName, 'Aarav Sharma');
  assert.equal(enriched.room, 'Ward-B2');

  // Preserves already resolved names
  const unchanged = enrichTaskWithPatientLookup(
    { id: '102', patientId: 12, patientName: 'Existing Custom Name', room: 'Room 9' },
    lookup
  );
  assert.equal(unchanged.patientName, 'Existing Custom Name');
  assert.equal(unchanged.room, 'Room 9');
});

test('buildNurseDailyTasksQueryParams builds clean Swagger GET /nurses/{nurse_id}/tasks parameters', () => {
  assert.deepEqual(
    buildNurseDailyTasksQueryParams({
      date: '2026-12-14',
      page: 1,
      size: 20,
      patient_id: 86,
      status: 'Pending',
      priority: 'High',
      search: '  vitals  ',
    }),
    {
      page: 1,
      size: 20,
      date: '2026-12-14',
      patient_id: 86,
      status: 'Pending',
      priority: 'high',
      search: 'vitals',
    }
  );

  assert.deepEqual(
    buildNurseDailyTasksQueryParams({
      date: '',
      patient_id: 'All',
      status: 'All',
      priority: 'All',
      search: '   ',
    }),
    { page: 1, size: 20 }
  );
});

test('extractNurseTaskCounts prioritizes NurseTaskListWithCountsResponse and falls back safely', () => {
  assert.deepEqual(
    extractNurseTaskCounts(
      {
        total_tasks: 5,
        pending_tasks: 2,
        completed_tasks: 2,
        delayed_tasks: 1,
      },
      []
    ),
    { total: 5, pending: 2, completed: 2, delayed: 1 }
  );

  // When summary counts are zeroed despite returned items, fall back to item counts
  assert.deepEqual(
    extractNurseTaskCounts(
      {
        total_tasks: 0,
        pending_tasks: 0,
        completed_tasks: 0,
        delayed_tasks: 0,
      },
      [{ status: 'Pending' }, { status: 'Completed' }]
    ),
    { total: 2, pending: 1, completed: 1, delayed: 0 }
  );

  // When summary fields are absent, compute from fallback list
  assert.deepEqual(
    extractNurseTaskCounts(null, [
      { status: 'Pending' },
      { status: 'Delayed' },
      { status: 'Pending' },
    ]),
    { total: 3, pending: 2, completed: 0, delayed: 1 }
  );
});

test('cleanTaskDescription strips placeholder strings and preserves clinical notes', () => {
  assert.equal(cleanTaskDescription('string'), '');
  assert.equal(cleanTaskDescription('  String  '), '');
  assert.equal(cleanTaskDescription('null'), '');
  assert.equal(cleanTaskDescription('undefined'), '');
  assert.equal(cleanTaskDescription('N/A'), '');
  assert.equal(cleanTaskDescription(''), '');
  assert.equal(cleanTaskDescription(null), '');
  assert.equal(cleanTaskDescription('Check BP before rounds'), 'Check BP before rounds');
});
