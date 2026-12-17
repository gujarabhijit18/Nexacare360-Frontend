export interface RazorpayOrderDetails {
  key_id: string;
  gateway_order_id: string;
  amount: string;
  currency: string;
}

export interface RazorpayCheckoutResult {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface RazorpayCheckoutOptions {
  key: string;
  amount: string;
  currency: string;
  order_id: string;
  name: string;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

/** Keep one key for the whole attempt, including checkout and verification retries. */
export function retainAttemptKey(existing: string | null | undefined, createKey: () => string = createIdempotencyKey): string {
  const key = existing?.trim() ?? '';
  if (key) return key;
  const created = createKey().trim();
  if (!created) throw new Error('Could not create a payment attempt id.');
  return created;
}

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

/** Order creation sends only the attempt id. The server decides the payable amount. */
export function buildPaymentOrderPayload(idempotencyKey: string): { idempotency_key: string } {
  const key = idempotencyKey.trim();
  if (!key) throw new Error('A payment attempt id is required.');
  return { idempotency_key: key };
}

/**
 * Checkout must use the order response as-is.
 * Amount is not converted, multiplied, or replaced with the plan price.
 */
export function buildCheckoutOptions(order: RazorpayOrderDetails, merchantName: string): RazorpayCheckoutOptions {
  const amount = order.amount?.trim() ?? '';
  const currency = order.currency?.trim() ?? '';
  const key = order.key_id?.trim() ?? '';
  const orderId = order.gateway_order_id?.trim() ?? '';
  if (!key || !orderId || !amount || !currency) {
    throw new Error('Payment order is missing checkout details from the server.');
  }
  if (!/^\d+(\.\d+)?$/.test(amount)) {
    throw new Error('Payment amount from the server is not a valid amount.');
  }
  return {
    key,
    amount,
    currency,
    order_id: orderId,
    name: merchantName.trim() || 'NexaCare',
  };
}

export function buildVerifyPayload(result: Partial<RazorpayCheckoutResult>): RazorpayCheckoutResult {
  const razorpay_order_id = result.razorpay_order_id?.trim() ?? '';
  const razorpay_payment_id = result.razorpay_payment_id?.trim() ?? '';
  const razorpay_signature = result.razorpay_signature?.trim() ?? '';
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    throw new Error('Razorpay did not return the details needed to verify this payment.');
  }
  return { razorpay_order_id, razorpay_payment_id, razorpay_signature };
}

/** Checkout completion is not a successful payment. Only backend verification is. */
export function canAnnouncePaymentSuccess(verified: boolean): boolean {
  return verified;
}
