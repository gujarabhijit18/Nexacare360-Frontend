import { useCallback, useEffect, useRef, useState } from 'react';
import { CreditCard, RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import { GlassCard } from '@/components/cards/GlassCard';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  cancelHospitalSubscription,
  createSubscriptionPaymentOrder,
  getApiErrorMessage,
  getCurrentHospitalSubscription,
  listActiveSubscriptionPlans,
  listHospitalSubscriptionHistory,
  listSubscriptionPayments,
  verifySubscriptionPayment,
  type HospitalSubscription,
  type SubscriptionPayment,
  type SubscriptionPlan,
} from '@/api/subscription.api';
import { openRazorpayCheckout } from '@/modules/subscription/razorpayCheckout';
import { canAnnouncePaymentSuccess, retainAttemptKey } from '@/modules/subscription/subscriptionPayment';

const formatMoney = (value: string | number | null | undefined) => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(amount);
};

const formatLimit = (value: number | null | undefined) => {
  if (value == null || value <= 0) return 'Unlimited';
  return value.toLocaleString('en-IN');
};

const formatDate = (value: string | null | undefined) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

const cycleLabel = (cycle: string | null | undefined) => {
  if (cycle === 'MONTHLY') return 'Monthly';
  if (cycle === 'QUARTERLY') return 'Quarterly';
  if (cycle === 'YEARLY') return 'Yearly';
  return cycle || '—';
};

const statusLabel = (status: string) =>
  status
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase()) || 'Unknown';

const statusClass = (status: string) => {
  const key = status.trim().toUpperCase();
  if (key === 'ACTIVE' || key === 'TRIAL' || key === 'TRIALING') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (key === 'SUSPENDED') return 'bg-amber-50 text-amber-700 border-amber-200';
  if (key === 'EXPIRED') return 'bg-rose-50 text-rose-700 border-rose-200';
  return 'bg-neutral-100 text-neutral-600 border-neutral-200';
};

const featureList = (features: string | null | undefined) => {
  const raw = (features ?? '').trim();
  if (!raw) return ['No modules included'];
  if (raw.toUpperCase() === 'ALL') return ['All modules'];
  return raw.split(',').map((item) => item.trim()).filter(Boolean);
};

const canCancel = (subscription: HospitalSubscription | null) => {
  const key = (subscription?.status ?? '').trim().toUpperCase();
  return Boolean(subscription) && key !== 'CANCELLED' && key !== 'CANCELED';
};

const canPay = (subscription: HospitalSubscription | null) => canCancel(subscription);

export function SubscriptionPage() {
  const { toast } = useToast();
  const [current, setCurrent] = useState<HospitalSubscription | null>(null);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [history, setHistory] = useState<HospitalSubscription[]>([]);
  const [payments, setPayments] = useState<SubscriptionPayment[]>([]);
  const [selectedPayment, setSelectedPayment] = useState<SubscriptionPayment | null>(null);
  const [paymentSubscriptionId, setPaymentSubscriptionId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentsError, setPaymentsError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelImmediately, setCancelImmediately] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [payPhase, setPayPhase] = useState<'idle' | 'ordering' | 'checkout' | 'verifying'>('idle');
  const attemptKeyRef = useRef<string | null>(null);

  const loadPayments = useCallback(async (subscriptionId: number) => {
    setPaymentsLoading(true);
    setPaymentsError(null);
    setPaymentSubscriptionId(subscriptionId);
    try {
      const rows = await listSubscriptionPayments(subscriptionId);
      setPayments(rows);
      setSelectedPayment(rows[0] ?? null);
    } catch (err) {
      setPayments([]);
      setSelectedPayment(null);
      setPaymentsError(getApiErrorMessage(err));
    } finally {
      setPaymentsLoading(false);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [subscription, planList, historyList] = await Promise.all([
        getCurrentHospitalSubscription(),
        listActiveSubscriptionPlans(),
        listHospitalSubscriptionHistory(),
      ]);
      setCurrent(subscription);
      setPlans(planList);
      setHistory(historyList);
      const paymentTarget = subscription?.id ?? historyList[0]?.id ?? null;
      if (paymentTarget) {
        await loadPayments(paymentTarget);
      } else {
        setPayments([]);
        setSelectedPayment(null);
        setPaymentSubscriptionId(null);
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [loadPayments]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    attemptKeyRef.current = null;
  }, [current?.id]);

  const startPayment = async () => {
    if (!current || payPhase !== 'idle') return;
    const attemptKey = retainAttemptKey(attemptKeyRef.current);
    attemptKeyRef.current = attemptKey;
    setPayPhase('ordering');
    try {
      const order = await createSubscriptionPaymentOrder(current.id, attemptKey);
      setPayPhase('checkout');
      const checkoutResult = await openRazorpayCheckout(order);
      setPayPhase('verifying');
      const verified = await verifySubscriptionPayment(current.id, checkoutResult);
      if (canAnnouncePaymentSuccess(true)) {
        attemptKeyRef.current = null;
        toast.success(verified.message);
        await load();
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setPayPhase('idle');
    }
  };

  const submitCancel = async () => {
    if (!current || cancelling) return;
    setCancelling(true);
    try {
      const result = await cancelHospitalSubscription(current.id, cancelImmediately);
      setCancelOpen(false);
      setCancelImmediately(false);
      await load();
      toast.success(result.message);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Subscription"
        subtitle="Your hospital plan, limits, billing history, and invoices."
        action={
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 dark:border-white/10 dark:bg-transparent dark:text-neutral-200"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        }
      />

      {loading ? (
        <GlassCard className="animate-pulse">
          <div className="h-4 w-40 rounded bg-neutral-200 dark:bg-white/10" />
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="h-16 rounded-xl bg-neutral-100 dark:bg-white/5" />
            <div className="h-16 rounded-xl bg-neutral-100 dark:bg-white/5" />
            <div className="h-16 rounded-xl bg-neutral-100 dark:bg-white/5" />
          </div>
        </GlassCard>
      ) : error ? (
        <GlassCard className="text-center">
          <p className="font-semibold text-neutral-800 dark:text-white">Could not load subscription</p>
          <p className="mt-1 text-sm text-neutral-500">{error}</p>
          <button type="button" onClick={() => void load()} className="mt-4 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white">
            Retry
          </button>
        </GlassCard>
      ) : (
        <>
          {current ? (
            <GlassCard glow="cyan">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">Current plan</p>
                  <h2 className="mt-1 text-2xl font-semibold text-neutral-900 dark:text-white">
                    {current.plan_name || `Plan #${current.plan_id}`}
                  </h2>
                  <p className="mt-1 text-sm text-neutral-500">{formatMoney(current.price_paid)} · {cycleLabel(current.billing_cycle)}</p>
                </div>
                <span className={`inline-flex w-fit rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClass(current.status)}`}>
                  {statusLabel(current.status)}
                </span>
              </div>
              <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Detail label="Start date" value={formatDate(current.start_date)} />
                <Detail label="End date" value={formatDate(current.end_date)} />
                <Detail label="Doctor limit" value={formatLimit(current.max_doctors)} />
                <Detail label="Patient limit" value={formatLimit(current.max_patients)} />
                <Detail label="Trial ends" value={current.trial_end_date ? formatDate(current.trial_end_date) : 'Not a trial'} />
                <Detail label="Auto renew" value={current.auto_renew ? 'On' : 'Off'} />
                <Detail label="Access" value={current.is_currently_valid ? 'Valid' : 'Not valid'} />
                <Detail label="Transaction" value={current.transaction_id || '—'} />
              </dl>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {featureList(current.features).map((feature) => (
                  <span key={feature} className="rounded-full border border-cyan-100 bg-cyan-50 px-2.5 py-1 text-xs font-medium text-cyan-800 dark:border-cyan-400/20 dark:bg-cyan-400/10 dark:text-cyan-200">
                    {feature}
                  </span>
                ))}
              </div>
              {current.cancel_at_period_end && (
                <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  Cancellation is scheduled for {formatDate(current.end_date)}.
                </p>
              )}
              {(canPay(current) || canCancel(current)) && (
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  {canPay(current) && (
                    <button
                      type="button"
                      disabled={payPhase !== 'idle'}
                      onClick={() => void startPayment()}
                      className="rounded-lg bg-cyan-600 px-3 py-2 text-sm font-medium text-white hover:bg-cyan-700 disabled:opacity-50"
                    >
                      {payPhase === 'ordering' ? 'Creating order...' : payPhase === 'checkout' ? 'Checkout open...' : payPhase === 'verifying' ? 'Verifying payment...' : 'Pay with Razorpay'}
                    </button>
                  )}
                  {canCancel(current) && (
                    <button
                      type="button"
                      onClick={() => setCancelOpen(true)}
                      disabled={payPhase !== 'idle'}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                    >
                      Cancel subscription
                    </button>
                  )}
                </div>
              )}
              {payPhase === 'verifying' && (
                <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-300">
                  Checkout finished. Payment is confirmed only after the hospital server verifies it.
                </p>
              )}
            </GlassCard>
          ) : (
            <GlassCard className="text-center">
              <CreditCard className="mx-auto text-neutral-400" />
              <p className="mt-2 font-semibold text-neutral-800 dark:text-white">No current subscription</p>
              <p className="mt-1 text-sm text-neutral-500">This hospital does not have an active plan yet.</p>
            </GlassCard>
          )}

          <section>
            <h3 className="mb-3 text-sm font-semibold text-neutral-800 dark:text-white">Compare plans</h3>
            {plans.length === 0 ? (
              <GlassCard><p className="text-sm text-neutral-500">No active plans are available.</p></GlassCard>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {plans.map((plan) => {
                  const isCurrent = current?.plan_id === plan.id;
                  const currentPrice = Number(current?.price_paid ?? NaN);
                  const planPrice = Number(plan.price);
                  const upgrade = isCurrent ? false : Number.isFinite(currentPrice) && planPrice > currentPrice;
                  return (
                    <GlassCard key={plan.id} className={isCurrent ? 'border-cyan-300 dark:border-cyan-400/40' : undefined}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-neutral-900 dark:text-white">{plan.name}</p>
                          <p className="mt-1 text-lg font-semibold text-neutral-800 dark:text-neutral-100">{formatMoney(plan.price)}</p>
                          <p className="text-xs text-neutral-500">{cycleLabel(plan.billing_cycle)} · {plan.duration_days} days</p>
                        </div>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${isCurrent ? 'bg-cyan-600 text-white' : upgrade ? 'bg-emerald-50 text-emerald-700' : 'bg-neutral-100 text-neutral-600'}`}>
                          {isCurrent ? 'Current' : upgrade ? 'Upgrade' : 'Available'}
                        </span>
                      </div>
                      <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-300">{plan.description || 'No description'}</p>
                      <dl className="mt-3 space-y-1 text-sm text-neutral-700 dark:text-neutral-200">
                        <div className="flex justify-between"><dt>Doctors</dt><dd>{formatLimit(plan.max_doctors)}</dd></div>
                        <div className="flex justify-between"><dt>Patients</dt><dd>{formatLimit(plan.max_patients)}</dd></div>
                      </dl>
                      <p className="mt-3 text-xs text-neutral-500">{featureList(plan.features).join(', ')}</p>
                    </GlassCard>
                  );
                })}
              </div>
            )}
          </section>

          <GlassCard>
            <h3 className="mb-3 text-sm font-semibold text-neutral-800 dark:text-white">Subscription history</h3>
            {history.length === 0 ? (
              <p className="py-6 text-center text-sm text-neutral-500">No subscription history yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="border-b border-neutral-200 text-xs uppercase tracking-wide text-neutral-500 dark:border-white/10">
                    <tr>
                      {['Plan', 'Status', 'Billing', 'Start', 'End', 'Doctors', 'Patients', 'Price'].map((heading) => (
                        <th key={heading} className="px-3 py-2 font-semibold">{heading}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((row) => (
                      <tr
                        key={row.id}
                        className="cursor-pointer border-b border-neutral-100 hover:bg-neutral-50 dark:border-white/5 dark:hover:bg-white/5"
                        onClick={() => void loadPayments(row.id)}
                      >
                        <td className="px-3 py-3 font-medium text-neutral-800 dark:text-white">{row.plan_name || `Plan #${row.plan_id}`}</td>
                        <td className="px-3 py-3"><span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusClass(row.status)}`}>{statusLabel(row.status)}</span></td>
                        <td className="px-3 py-3 text-neutral-600 dark:text-neutral-300">{cycleLabel(row.billing_cycle)}</td>
                        <td className="px-3 py-3 text-neutral-600 dark:text-neutral-300">{formatDate(row.start_date)}</td>
                        <td className="px-3 py-3 text-neutral-600 dark:text-neutral-300">{formatDate(row.end_date)}</td>
                        <td className="px-3 py-3">{formatLimit(row.max_doctors)}</td>
                        <td className="px-3 py-3">{formatLimit(row.max_patients)}</td>
                        <td className="px-3 py-3 font-medium">{formatMoney(row.price_paid)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </GlassCard>

          <div className="grid gap-4 xl:grid-cols-5">
            <GlassCard className="xl:col-span-3">
              <h3 className="mb-3 text-sm font-semibold text-neutral-800 dark:text-white">
                Payment history{paymentSubscriptionId ? ` · #${paymentSubscriptionId}` : ''}
              </h3>
              {paymentsLoading ? (
                <p className="py-6 text-center text-sm text-neutral-500">Loading payments...</p>
              ) : paymentsError ? (
                <div className="py-6 text-center">
                  <p className="text-sm text-neutral-500">{paymentsError}</p>
                  {paymentSubscriptionId && (
                    <button type="button" onClick={() => void loadPayments(paymentSubscriptionId)} className="mt-3 rounded-lg bg-cyan-600 px-3 py-1.5 text-sm text-white">
                      Retry
                    </button>
                  )}
                </div>
              ) : payments.length === 0 ? (
                <p className="py-6 text-center text-sm text-neutral-500">No payments for this subscription.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="border-b border-neutral-200 text-xs uppercase tracking-wide text-neutral-500 dark:border-white/10">
                      <tr>
                        {['Invoice', 'Amount', 'Status', 'Gateway', 'Paid', 'Transaction'].map((heading) => (
                          <th key={heading} className="px-3 py-2 font-semibold">{heading}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {payments.map((payment) => (
                        <tr
                          key={payment.id}
                          onClick={() => setSelectedPayment(payment)}
                          className={`cursor-pointer border-b border-neutral-100 dark:border-white/5 ${selectedPayment?.id === payment.id ? 'bg-cyan-50/70 dark:bg-cyan-400/10' : 'hover:bg-neutral-50 dark:hover:bg-white/5'}`}
                        >
                          <td className="px-3 py-3 font-medium">{payment.invoice_number || '—'}</td>
                          <td className="px-3 py-3">{formatMoney(payment.amount)}</td>
                          <td className="px-3 py-3">{statusLabel(payment.payment_status)}</td>
                          <td className="px-3 py-3">{payment.payment_gateway || '—'}</td>
                          <td className="px-3 py-3">{formatDate(payment.paid_at || payment.created_at)}</td>
                          <td className="px-3 py-3 font-mono text-xs">{payment.transaction_id || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </GlassCard>

            <GlassCard className="xl:col-span-2">
              <h3 className="mb-3 text-sm font-semibold text-neutral-800 dark:text-white">Invoice</h3>
              {selectedPayment ? (
                <dl className="space-y-2 text-sm">
                  <InvoiceRow label="Invoice number" value={selectedPayment.invoice_number || '—'} />
                  <InvoiceRow label="Amount" value={formatMoney(selectedPayment.amount)} />
                  <InvoiceRow label="Status" value={statusLabel(selectedPayment.payment_status)} />
                  <InvoiceRow label="Gateway" value={selectedPayment.payment_gateway || '—'} />
                  <InvoiceRow label="Order ID" value={selectedPayment.gateway_order_id || '—'} />
                  <InvoiceRow label="Transaction" value={selectedPayment.transaction_id || '—'} />
                  <InvoiceRow label="Paid on" value={formatDate(selectedPayment.paid_at)} />
                  <InvoiceRow label="Created" value={formatDate(selectedPayment.created_at)} />
                  {selectedPayment.failure_reason && <InvoiceRow label="Failure" value={selectedPayment.failure_reason} />}
                </dl>
              ) : (
                <p className="text-sm text-neutral-500">Select a payment to view its invoice.</p>
              )}
            </GlassCard>
          </div>
        </>
      )}

      {cancelOpen && current && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/40 p-4" onClick={() => !cancelling && setCancelOpen(false)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl dark:bg-[#0b0f19]" onClick={(event) => event.stopPropagation()}>
            <h3 className="text-base font-semibold text-neutral-900 dark:text-white">Cancel subscription</h3>
            <p className="mt-2 text-sm leading-6 text-neutral-600 dark:text-neutral-300">
              Cancel {current.plan_name || 'this plan'}? Leave immediate cancellation off to keep access until {formatDate(current.end_date)}.
            </p>
            <label className="mt-4 flex items-start gap-2 text-sm text-neutral-700 dark:text-neutral-200">
              <input type="checkbox" className="mt-1" checked={cancelImmediately} disabled={cancelling} onChange={(event) => setCancelImmediately(event.target.checked)} />
              Cancel immediately
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" disabled={cancelling} onClick={() => setCancelOpen(false)} className="rounded-lg border border-neutral-200 px-4 py-2 text-sm">
                Back
              </button>
              <button type="button" disabled={cancelling} onClick={() => void submitCancel()} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
                {cancelling ? 'Cancelling...' : cancelImmediately ? 'Cancel now' : 'Cancel at period end'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const Detail = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-xl border border-neutral-100 bg-neutral-50 px-3 py-2 dark:border-white/10 dark:bg-white/5">
    <dt className="text-xs text-neutral-500">{label}</dt>
    <dd className="mt-0.5 text-sm font-medium text-neutral-800 dark:text-white">{value}</dd>
  </div>
);

const InvoiceRow = ({ label, value }: { label: string; value: string }) => (
  <div className="flex items-start justify-between gap-3 border-b border-neutral-100 pb-2 dark:border-white/10">
    <dt className="text-neutral-500">{label}</dt>
    <dd className="text-right font-medium text-neutral-800 dark:text-white">{value}</dd>
  </div>
);
