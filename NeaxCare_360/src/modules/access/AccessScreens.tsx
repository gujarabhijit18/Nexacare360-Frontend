import { MODULE_RESTRICTION_MESSAGE, SUBSCRIPTION_RESTRICTION_MESSAGE } from './accessControl';

export function SubscriptionRestricted() {
  return (
    <section className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Subscription</p>
      <h1 className="mt-2 text-2xl font-semibold text-neutral-900 dark:text-white">Subscription Expired</h1>
      <p className="mt-2 text-sm leading-6 text-neutral-600 dark:text-neutral-300">{SUBSCRIPTION_RESTRICTION_MESSAGE}</p>
    </section>
  );
}

export function ModuleRestricted() {
  return (
    <section className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <h1 className="text-lg font-semibold text-neutral-900 dark:text-white">{MODULE_RESTRICTION_MESSAGE}</h1>
    </section>
  );
}

export function AccessCheck() {
  return <p className="px-4 py-8 text-center text-sm text-neutral-500">Checking access...</p>;
}
