interface FilterTabsProps {
  tabs: string[];
  active: string;
  onChange: (tab: string) => void;
}

export function FilterTabs({ tabs, active, onChange }: FilterTabsProps) {
  return (
    <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100/80 rounded-2xl border border-slate-200/70 select-none">
      {tabs.map((tab) => {
        const isActive = active === tab;
        return (
          <button
            key={tab}
            type="button"
            onClick={() => onChange(tab)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all duration-150 shrink-0 ${
              isActive
                ? 'bg-white text-indigo-700 shadow-xs border border-slate-200/60'
                : 'text-slate-700 hover:text-slate-900 hover:bg-white/80'
            }`}
          >
            {tab}
          </button>
        );
      })}
    </div>
  );
}
