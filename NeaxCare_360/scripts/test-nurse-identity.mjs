import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildWeeklySlotsFromNurseShifts,
  formatLocalIsoDate,
  isNurseProfileForUser,
  isStaffProfileForUser,
  matchLoggedInNurse,
  matchLoggedInStaff,
  normalizeScheduleDayOfWeek,
} from '../src/modules/nurse/services/nurseIdentityRules.ts';

const nursesDirectory = [
  { id: 1, user_id: 13, nurse_code: 'NUR-001', full_name: 'Test Nurse', email: 'testnurse@nexacare.com' },
  { id: 4, user_id: 29, nurse_code: 'NUR-004', full_name: 'Sanvi Patil', email: 'sanvi@nexacare.com' },
];

const staffDirectory = [
  { id: 1, staff_code: 'STAFF002', full_name: 'Test Nurse', email: 'testnurse@nexacare.com', role_name: 'Nurse' },
  { id: 13, staff_code: 'st-1004', full_name: 'Sanvi Patil', email: 'sanvi@nexacare.com', role_name: 'Nurse' },
];

test('matchLoggedInNurse & matchLoggedInStaff prevent authUserId === staff.id collision (Test Nurse #13 vs Sanvi Patil)', () => {
  const identity = {
    authUserId: 13,
    email: 'testnurse@nexacare.com',
    name: 'Test Nurse',
    userCode: 'STAFF002',
  };

  const matchedNurse = matchLoggedInNurse(nursesDirectory, identity);
  assert.ok(matchedNurse);
  assert.equal(matchedNurse.id, 1);
  assert.equal(matchedNurse.full_name, 'Test Nurse');

  const matchedStaff = matchLoggedInStaff(staffDirectory, identity);
  assert.ok(matchedStaff);
  assert.equal(matchedStaff.id, 1);
  assert.equal(matchedStaff.full_name, 'Test Nurse');
  assert.notEqual(matchedStaff.id, 13);
});

test('matchLoggedInNurse allows nurse where nurse.id === authUserId when user_id matches', () => {
  const nursesSameId = [
    { id: 5, user_id: 5, nurse_code: 'NUR-005', full_name: 'Maya Deshmukh', email: 'maya@nexacare.com' },
  ];
  const matched = matchLoggedInNurse(nursesSameId, {
    authUserId: 5,
    email: 'maya@nexacare.com',
    name: 'Maya Deshmukh',
  });
  assert.ok(matched);
  assert.equal(matched.id, 5);
});

test('matchLoggedInNurse and matchLoggedInStaff return null when no genuine match exists', () => {
  const unknownIdentity = {
    authUserId: 999,
    email: 'unknown@nexacare.com',
    name: 'Unknown Nurse',
    userCode: 'NONE',
  };
  assert.equal(matchLoggedInNurse(nursesDirectory, unknownIdentity), null);
  assert.equal(matchLoggedInStaff(staffDirectory, unknownIdentity), null);
});

test('isNurseProfileForUser and isStaffProfileForUser reject another nurse or staff profile', () => {
  const loggedInUser = {
    authUserId: 13,
    email: 'testnurse@nexacare.com',
    name: 'Test Nurse',
  };

  assert.equal(isNurseProfileForUser(nursesDirectory[1], loggedInUser), false);
  assert.equal(isNurseProfileForUser(nursesDirectory[0], loggedInUser), true);

  assert.equal(isStaffProfileForUser(staffDirectory[1], loggedInUser), false);
  assert.equal(isStaffProfileForUser(staffDirectory[0], loggedInUser), true);

  // Even without email, reject clearly different full_name
  assert.equal(
    isStaffProfileForUser(
      { id: 13, full_name: 'Sanvi Patil', staff_code: 'st-1004' },
      { authUserId: 13, name: 'Test Nurse' }
    ),
    false
  );
});

test('matchLoggedInStaff rejects explicitStaffId pointing to another person when user is absent from directory', () => {
  const onlyOtherStaff = [
    { id: 13, staff_code: 'st-1004', full_name: 'Sanvi Patil', email: 'sanvi@nexacare.com', role_name: 'Nurse' },
  ];
  const matched = matchLoggedInStaff(onlyOtherStaff, {
    authUserId: 13,
    email: 'testnurse@nexacare.com',
    name: 'Test Nurse',
    userCode: 'NRS-2026',
    explicitStaffId: 13,
  });
  assert.equal(matched, null);
});

test('isStaffProfileForUser & isNurseProfileForUser reject unrelated records when email is missing', () => {
  // Swagger NurseResponse does not always include email
  assert.equal(
    isNurseProfileForUser(
      { id: 4, user_id: 29, nurse_code: 'NUR-004', full_name: 'Sanvi Patil' },
      { authUserId: 13, name: 'Test Nurse', userCode: 'NUR-001' }
    ),
    false
  );
  assert.equal(
    isNurseProfileForUser(
      { id: 1, user_id: 13, nurse_code: 'NUR-001' },
      { authUserId: 13, name: 'Test Nurse', email: 'testnurse@nexacare.com' }
    ),
    true
  );
  // Missing comparable match must fail when identity has identifying info
  assert.equal(
    isStaffProfileForUser(
      { id: 13, staff_code: 'st-1004' },
      { authUserId: 13, name: 'Test Nurse', email: 'testnurse@nexacare.com' }
    ),
    false
  );
});

test('normalizeScheduleDayOfWeek normalizes numeric 0-6, numeric strings, and weekday names', () => {
  assert.equal(normalizeScheduleDayOfWeek(0), 0);
  assert.equal(normalizeScheduleDayOfWeek(6), 6);
  assert.equal(normalizeScheduleDayOfWeek('4'), 4);
  assert.equal(normalizeScheduleDayOfWeek('Monday'), 0);
  assert.equal(normalizeScheduleDayOfWeek('fri'), 4);
  assert.equal(normalizeScheduleDayOfWeek('Sunday'), 6);
  assert.equal(normalizeScheduleDayOfWeek(7), null);
  assert.equal(normalizeScheduleDayOfWeek('invalid'), null);
});

test('buildWeeklySlotsFromNurseShifts builds weekly schedule from current-week shifts and excludes cancelled', () => {
  const refWednesday = new Date(2026, 10, 25); // 2026-11-25 (Wednesday); week is 2026-11-23 .. 2026-11-29
  assert.equal(formatLocalIsoDate(refWednesday), '2026-11-25');

  const slots = buildWeeklySlotsFromNurseShifts(
    [
      {
        id: 10,
        shift_name: 'Morning Shift',
        shift_date: '2026-11-23', // Monday -> day_of_week 0
        start_time: '07:00:00',
        end_time: '15:00:00',
        status: 'Scheduled',
      },
      {
        id: 11,
        shift_name: 'Night Shift',
        shift_date: '2026-11-27', // Friday -> day_of_week 4
        start_time: '21:00:00',
        end_time: '05:00:00',
        status: 'Active',
      },
      {
        id: 12,
        shift_name: 'Cancelled Shift',
        shift_date: '2026-11-25',
        start_time: '09:00:00',
        end_time: '17:00:00',
        status: 'Cancelled',
      },
      {
        id: 13,
        shift_name: 'Old Week Shift',
        shift_date: '2026-11-16',
        start_time: '07:00:00',
        end_time: '15:00:00',
        status: 'Completed',
      },
    ],
    null,
    refWednesday
  );

  assert.equal(slots.length, 2);
  assert.equal(slots[0].day_of_week, 0);
  assert.equal(slots[0].shift_name, 'Morning Shift');
  assert.equal(slots[1].day_of_week, 4);
  assert.equal(slots[1].shift_name, 'Night Shift');

  // Falls back to currentShiftDetail if no shifts fall inside the reference week
  const fallbackSlots = buildWeeklySlotsFromNurseShifts(
    [],
    {
      shift_name: 'Evening Shift',
      shift_date: '2026-11-27',
      start_time: '14:00:00',
      end_time: '22:00:00',
      status: 'Scheduled',
    },
    refWednesday
  );
  assert.equal(fallbackSlots.length, 1);
  assert.equal(fallbackSlots[0].day_of_week, 4);
  assert.equal(fallbackSlots[0].shift_name, 'Evening Shift');
});
