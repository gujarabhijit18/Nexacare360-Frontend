import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const loadModule = (sourceUrl, filename) => {
  const compiled = ts.transpileModule(readFileSync(sourceUrl, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const compiledPath = join(mkdtempSync(join(tmpdir(), 'access-control-')), filename);
  writeFileSync(compiledPath, compiled);
  return import(pathToFileURL(compiledPath).href);
};

const hospital = await loadModule(new URL('../src/modules/access/accessControl.ts', import.meta.url), 'hospitalAccess.mjs');
const superAdmin = await loadModule(
  '/home/ganesh/Desktop/Nexa-Superadmin/NexaCare360_SuperAdmin/NexaCareSuperAdmin/src/features/access/accessControl.ts',
  'superAdminAccess.mjs',
);

const hospitalUser = {
  ready: true,
  actor: 'hospital_user',
  subscriptionValid: true,
  features: 'PATIENT_MGMT,BILLING',
  activeModules: ['PATIENT_MGMT', 'BILLING'],
  blockedModules: [],
  permissions: ['patients:read', 'billing:read'],
};

test('hospital admin access requires plan features, an active module, and RBAC', () => {
  assert.equal(hospital.evaluatePageAccess('patients', hospitalUser, true).reason, 'allowed');
  assert.equal(hospital.evaluatePageAccess('pharmacy-medicines', hospitalUser, true).reason, 'subscription');
  assert.equal(hospital.evaluatePageAccess('patients', { ...hospitalUser, activeModules: ['BILLING'] }, true).reason, 'module');
  assert.equal(hospital.evaluatePageAccess('patients', { ...hospitalUser, permissions: ['billing:read'] }, true).reason, 'rbac');
  assert.equal(hospital.evaluatePageAccess('patients', hospitalUser, false).reason, 'rbac');
});

test('super admin keeps page access when a hospital subscription or module would block a hospital user', () => {
  const blocked = {
    ...hospitalUser,
    actor: 'super_admin',
    subscriptionValid: false,
    features: '',
    activeModules: [],
  };
  assert.equal(hospital.evaluatePageAccess('patients', blocked, true).reason, 'allowed');
  assert.equal(hospital.evaluatePageAccess('patients', blocked, false).reason, 'rbac');
});

test('an ordinary 403 stays an RBAC failure for both roles', () => {
  const error = { response: { status: 403, data: { detail: 'Missing permission: patients:create' } } };
  assert.equal(hospital.classifyAccessError(error).kind, 'rbac');
  assert.equal(superAdmin.classifyAccessError(error).kind, 'rbac');
  assert.equal(superAdmin.loginFailureMessage(error, 'fallback'), 'Missing permission: patients:create');
});

test('subscription and module responses are classified from their code or detail', () => {
  const expired = { response: { status: 403, data: { code: 'SUBSCRIPTION_EXPIRED', detail: 'Subscription expired' } } };
  const disabled = { response: { status: 403, data: { detail: 'This module is disabled for your hospital. Contact Super Admin.' } } };
  assert.equal(hospital.classifyAccessError(expired).kind, 'subscription');
  assert.equal(superAdmin.classifyAccessError(expired).kind, 'subscription');
  assert.equal(superAdmin.loginFailureMessage(expired, 'fallback'), superAdmin.SUBSCRIPTION_RESTRICTION_MESSAGE);
  assert.equal(hospital.classifyAccessError(disabled).kind, 'module');
  assert.equal(superAdmin.classifyAccessError(disabled).kind, 'module');
  assert.equal(superAdmin.loginFailureMessage(disabled, 'fallback'), superAdmin.MODULE_RESTRICTION_MESSAGE);
});

test('doctor and patient limit errors stay separate from subscription restrictions', () => {
  const doctors = { response: { status: 400, data: { code: 'DOCTOR_LIMIT_REACHED', detail: 'Doctor limit reached' } } };
  const patients = { response: { status: 409, data: { detail: 'Maximum number of patients reached' } } };
  assert.equal(hospital.classifyAccessError(doctors).kind, 'limit');
  assert.equal(hospital.classifyAccessError(doctors).limit, 'doctors');
  assert.equal(hospital.classifyAccessError(patients).kind, 'limit');
  assert.equal(hospital.classifyAccessError(patients).limit, 'patients');
  assert.equal(superAdmin.classifyAccessError(doctors).kind, 'limit');
});
