import test from 'node:test';
import assert from 'node:assert/strict';

import {
  isNurseProfileForUser,
  isStaffProfileForUser,
  matchLoggedInNurse,
  matchLoggedInStaff,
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
