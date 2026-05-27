interface InventoryCardProps {
  label: string;
  count: number;
  color: 'emerald' | 'amber' | 'rose' | 'indigo';
}

export function InventoryCard({ label, count, color }: InventoryCardProps) {
  const map: Record<InventoryCardProps['color'], string> = {
    emerald: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
    amber: 'bg-amber-500/10 border-amber-500/20 text-amber-400',
    rose: 'bg-rose-500/10 border-rose-500/20 text-rose-400',
    indigo: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400',
  };

  return (
    <div className={`p-4 rounded-xl border ${map[color]}`}>
      <p className="text-[10px] uppercase tracking-wider font-bold">{label}</p>
      <p className="mt-2 text-2xl font-bold">{count}</p>
    </div>
  );
}
