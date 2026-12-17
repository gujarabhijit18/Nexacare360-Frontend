import { useEffect, useState } from 'react';
import { PLAN_LIMIT_EVENT, type ClassifiedAccessError, type PlanLimit } from './accessControl';

export function PlanLimitNotice({ limit }: { limit: PlanLimit }) {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const onLimit = (event: Event) => {
      const detail = (event as CustomEvent<ClassifiedAccessError>).detail;
      if (detail?.limit !== limit) return;
      setMessage(detail.detail || (limit === 'doctors'
        ? 'The doctor limit for this subscription has been reached.'
        : 'The patient limit for this subscription has been reached.'));
    };
    window.addEventListener(PLAN_LIMIT_EVENT, onLimit);
    return () => window.removeEventListener(PLAN_LIMIT_EVENT, onLimit);
  }, [limit]);

  if (!message) return null;
  return (
    <p className="w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800" role="alert">
      {message}
    </p>
  );
}
