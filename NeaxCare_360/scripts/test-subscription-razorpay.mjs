import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const sourcePath = new URL('../src/modules/subscription/subscriptionPayment.ts', import.meta.url);
const compiled = ts.transpileModule(readFileSync(sourcePath, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const compiledPath = join(mkdtempSync(join(tmpdir(), 'subscription-payment-')), 'subscriptionPayment.mjs');
writeFileSync(compiledPath, compiled);

const {
  buildCheckoutOptions,
  buildPaymentOrderPayload,
  buildVerifyPayload,
  canAnnouncePaymentSuccess,
  createIdempotencyKey,
  isUuid,
  retainAttemptKey,
} = await import(pathToFileURL(compiledPath).href);

test('each new payment attempt gets a unique UUID', () => {
  const first = createIdempotencyKey();
  const second = createIdempotencyKey();
  assert.equal(isUuid(first), true);
  assert.equal(isUuid(second), true);
  assert.notEqual(first, second);
});

test('retries of the same attempt keep the original idempotency key', () => {
  let created = 0;
  const key = retainAttemptKey(null, () => {
    created += 1;
    return '11111111-1111-4111-8111-111111111111';
  });
  const retry = retainAttemptKey(key, () => {
    created += 1;
    return '22222222-2222-4222-8222-222222222222';
  });
  assert.equal(retry, key);
  assert.equal(created, 1);
});

test('order payload contains only the idempotency key', () => {
  const payload = buildPaymentOrderPayload('11111111-1111-4111-8111-111111111111');
  assert.deepEqual(payload, { idempotency_key: '11111111-1111-4111-8111-111111111111' });
  assert.deepEqual(Object.keys(payload), ['idempotency_key']);
});

test('checkout uses the server amount, currency, key, and order id without conversion', () => {
  const options = buildCheckoutOptions({
    key_id: 'rzp_test_key',
    gateway_order_id: 'order_123',
    amount: '4999.00',
    currency: 'INR',
  }, 'NexaCare');
  assert.equal(options.amount, '4999.00');
  assert.equal(options.currency, 'INR');
  assert.equal(options.key, 'rzp_test_key');
  assert.equal(options.order_id, 'order_123');
  assert.equal(options.amount === String(Number(options.amount) * 100), false);
});

test('verification payload is the Razorpay checkout response', () => {
  const payload = buildVerifyPayload({
    razorpay_order_id: 'order_123',
    razorpay_payment_id: 'pay_456',
    razorpay_signature: 'signed',
  });
  assert.deepEqual(payload, {
    razorpay_order_id: 'order_123',
    razorpay_payment_id: 'pay_456',
    razorpay_signature: 'signed',
  });
});

test('missing checkout proof is not sent for verification', () => {
  assert.throws(() => buildVerifyPayload({ razorpay_order_id: 'order_123' }), /verify this payment/);
});

test('payment success is announced only after backend verification', () => {
  assert.equal(canAnnouncePaymentSuccess(false), false);
  assert.equal(canAnnouncePaymentSuccess(true), true);
});
