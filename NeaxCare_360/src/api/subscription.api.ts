import api, { getApiErrorMessage } from '@/api/api';
import { buildPaymentOrderPayload, buildVerifyPayload, type RazorpayCheckoutResult } from '@/modules/subscription/subscriptionPayment';

export interface SubscriptionPlan {
  id: number;
  name: string;
  price: string;
  billing_cycle: string;
  duration_days: number;
  description: string | null;
  max_doctors: number | null;
  max_patients: number | null;
  features: string | null;
  is_active: boolean;
}

export interface HospitalSubscription {
  id: number;
  hospital_id: number;
  plan_id: number;
  status: string;
  start_date: string;
  end_date: string;
  trial_end_date: string | null;
  price_paid: string;
  billing_cycle: string;
  auto_renew: boolean;
  cancelled_at: string | null;
  cancel_at_period_end: boolean;
  transaction_id: string | null;
  created_at: string;
  plan_name: string | null;
  hospital_name: string | null;
  max_doctors: number | null;
  max_patients: number | null;
  features: string | null;
  is_currently_valid: boolean;
}

export interface SubscriptionPayment {
  id: number;
  subscription_id: number;
  amount: string;
  payment_gateway: string;
  gateway_order_id: string | null;
  transaction_id: string | null;
  payment_status: string;
  paid_at: string | null;
  invoice_number: string;
  failure_reason: string | null;
  created_at: string;
}

interface Envelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

const cycleSet = new Set(['MONTHLY', 'QUARTERLY', 'YEARLY']);

const money = (value: unknown) => {
  if (value == null || value === '') return '0.00';
  if (typeof value === 'number') return value.toFixed(2);
  return String(value);
};

const limit = (value: unknown): number | null => {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const normalizePlan = (raw: Record<string, unknown>): SubscriptionPlan | null => {
  const id = Number(raw.id);
  if (!Number.isFinite(id)) return null;
  const cycle = String(raw.billing_cycle ?? 'MONTHLY').toUpperCase();
  return {
    id,
    name: String(raw.name ?? 'Plan'),
    price: money(raw.price),
    billing_cycle: cycleSet.has(cycle) ? cycle : 'MONTHLY',
    duration_days: Number(raw.duration_days ?? 30) || 30,
    description: raw.description == null || raw.description === '' ? null : String(raw.description),
    max_doctors: limit(raw.max_doctors),
    max_patients: limit(raw.max_patients),
    features: raw.features == null ? null : String(raw.features),
    is_active: raw.is_active === undefined ? true : Boolean(raw.is_active),
  };
};

const normalizeSubscription = (raw: Record<string, unknown>): HospitalSubscription | null => {
  const id = Number(raw.id);
  if (!Number.isFinite(id)) return null;
  const cycle = String(raw.billing_cycle ?? 'MONTHLY').toUpperCase();
  return {
    id,
    hospital_id: Number(raw.hospital_id ?? 0),
    plan_id: Number(raw.plan_id ?? 0),
    status: String(raw.status ?? ''),
    start_date: String(raw.start_date ?? ''),
    end_date: String(raw.end_date ?? ''),
    trial_end_date: raw.trial_end_date == null ? null : String(raw.trial_end_date),
    price_paid: money(raw.price_paid),
    billing_cycle: cycleSet.has(cycle) ? cycle : 'MONTHLY',
    auto_renew: Boolean(raw.auto_renew),
    cancelled_at: raw.cancelled_at == null ? null : String(raw.cancelled_at),
    cancel_at_period_end: Boolean(raw.cancel_at_period_end),
    transaction_id: raw.transaction_id == null || raw.transaction_id === '' ? null : String(raw.transaction_id),
    created_at: String(raw.created_at ?? ''),
    plan_name: raw.plan_name == null ? null : String(raw.plan_name),
    hospital_name: raw.hospital_name == null ? null : String(raw.hospital_name),
    max_doctors: limit(raw.max_doctors),
    max_patients: limit(raw.max_patients),
    features: raw.features == null ? null : String(raw.features),
    is_currently_valid: Boolean(raw.is_currently_valid),
  };
};

const normalizePayment = (raw: Record<string, unknown>): SubscriptionPayment | null => {
  const id = Number(raw.id);
  if (!Number.isFinite(id)) return null;
  return {
    id,
    subscription_id: Number(raw.subscription_id ?? 0),
    amount: money(raw.amount),
    payment_gateway: String(raw.payment_gateway ?? ''),
    gateway_order_id: raw.gateway_order_id == null ? null : String(raw.gateway_order_id),
    transaction_id: raw.transaction_id == null ? null : String(raw.transaction_id),
    payment_status: String(raw.payment_status ?? ''),
    paid_at: raw.paid_at == null ? null : String(raw.paid_at),
    invoice_number: String(raw.invoice_number ?? ''),
    failure_reason: raw.failure_reason == null ? null : String(raw.failure_reason),
    created_at: String(raw.created_at ?? ''),
  };
};

const listFrom = (body: unknown) => {
  if (Array.isArray(body)) return body;
  const data = (body as Envelope<unknown> | null)?.data;
  return Array.isArray(data) ? data : [];
};

const isNotFound = (error: unknown) =>
  Boolean(error && typeof error === 'object' && (error as { response?: { status?: number } }).response?.status === 404);

export const getCurrentHospitalSubscription = async (): Promise<HospitalSubscription | null> => {
  try {
    const { data } = await api.get<Envelope<Record<string, unknown> | null>>('/subscriptions/current');
    if (!data?.data) return null;
    return normalizeSubscription(data.data);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
};

export const listActiveSubscriptionPlans = async (): Promise<SubscriptionPlan[]> => {
  const { data } = await api.get<unknown>('/subscriptions/plans', { params: { active_only: true } });
  return listFrom(data)
    .filter((item) => item && typeof item === 'object')
    .map((item) => normalizePlan(item as Record<string, unknown>))
    .filter((item): item is SubscriptionPlan => Boolean(item));
};

export const listHospitalSubscriptionHistory = async (): Promise<HospitalSubscription[]> => {
  const { data } = await api.get<unknown>('/subscriptions/history');
  return listFrom(data)
    .filter((item) => item && typeof item === 'object')
    .map((item) => normalizeSubscription(item as Record<string, unknown>))
    .filter((item): item is HospitalSubscription => Boolean(item));
};

export const listSubscriptionPayments = async (subscriptionId: number): Promise<SubscriptionPayment[]> => {
  const { data } = await api.get<unknown>(`/subscriptions/${subscriptionId}/payments`);
  return listFrom(data)
    .filter((item) => item && typeof item === 'object')
    .map((item) => normalizePayment(item as Record<string, unknown>))
    .filter((item): item is SubscriptionPayment => Boolean(item));
};

export interface RazorpayPaymentOrder {
  payment_id: number;
  subscription_id: number;
  gateway_order_id: string;
  amount: string;
  currency: string;
  key_id: string;
  payment_status: string;
  invoice_number: string;
}

const normalizeOrder = (raw: Record<string, unknown>): RazorpayPaymentOrder => ({
  payment_id: Number(raw.payment_id ?? 0),
  subscription_id: Number(raw.subscription_id ?? 0),
  gateway_order_id: String(raw.gateway_order_id ?? '').trim(),
  amount: String(raw.amount ?? '').trim(),
  currency: String(raw.currency ?? '').trim(),
  key_id: String(raw.key_id ?? '').trim(),
  payment_status: String(raw.payment_status ?? ''),
  invoice_number: String(raw.invoice_number ?? ''),
});

export const createSubscriptionPaymentOrder = async (subscriptionId: number, idempotencyKey: string): Promise<RazorpayPaymentOrder> => {
  const { data } = await api.post<Envelope<Record<string, unknown>>>(
    `/subscriptions/${subscriptionId}/payments/order`,
    buildPaymentOrderPayload(idempotencyKey),
  );
  if (data?.success === false) {
    throw new Error(data.message || 'Could not create the payment order.');
  }
  if (!data?.data) {
    throw new Error(data?.message || 'Payment order did not include checkout details.');
  }
  const order = normalizeOrder(data.data);
  if (!order.key_id || !order.gateway_order_id || !order.amount || !order.currency) {
    throw new Error('Payment order is missing checkout details from the server.');
  }
  return order;
};

export const verifySubscriptionPayment = async (subscriptionId: number, result: Partial<RazorpayCheckoutResult>) => {
  const payload = buildVerifyPayload(result);
  const { data } = await api.post<Envelope<Record<string, unknown>>>(
    `/subscriptions/${subscriptionId}/payments/verify`,
    payload,
  );
  if (data?.success === false) {
    throw new Error(data.message || 'Payment verification failed.');
  }
  return {
    message: data?.message || 'Payment verified',
    payment: data?.data ? normalizePayment(data.data) : null,
  };
};

export const cancelHospitalSubscription = async (subscriptionId: number, cancelImmediately: boolean) => {
  const { data } = await api.post<Envelope<Record<string, unknown>>>(`/subscriptions/${subscriptionId}/cancel`, {
    cancel_immediately: cancelImmediately,
  });
  return {
    message: data?.message || 'Subscription cancelled',
    subscription: data?.data ? normalizeSubscription(data.data) : null,
  };
};

export { getApiErrorMessage };
