interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const key = String(status || '').toLowerCase();
  const cls =
    key.includes('paid') ||
    key.includes('active') ||
    key.includes('delivered') ||
    key.includes('approved') ||
    key.includes('completed') ||
    key.includes('in stock')
      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
      : key.includes('refund')
        ? 'bg-purple-500/10 border-purple-500/20 text-purple-400'
        : key.includes('pending') || key.includes('low') || key.includes('transit') || key.includes('expiring')
          ? 'bg-amber-500/10 border-amber-500/20 text-amber-400'
          : 'bg-rose-500/10 border-rose-500/20 text-rose-400';

  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${cls}`}>
      {status || ''}
    </span>
  );
}
