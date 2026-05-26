import { getChartTheme, type ChartThemeVariant } from './chartTheme';

interface TooltipPayloadItem {
  dataKey?: string | number;
  name?: string;
  value?: number | string;
  color?: string;
}

interface ChartTooltipContentProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string | number;
}

export function createChartTooltipContent(variant: ChartThemeVariant = 'light') {
  const { colors } = getChartTheme(variant);

  return function ChartTooltipContent({
    active,
    payload,
    label,
  }: ChartTooltipContentProps) {
    if (!active || !payload?.length) return null;

    return (
      <div
        className="rounded-xl border px-3 py-2 shadow-lg text-xs"
        style={{
          background: colors.tooltipBg,
          borderColor: colors.tooltipBorder,
          color: colors.tooltipText,
        }}
      >
        {label != null && label !== '' && (
          <p className="font-bold mb-1.5 opacity-80">{String(label)}</p>
        )}
        <ul className="space-y-1">
          {payload.map((entry) => (
            <li key={String(entry.dataKey)} className="flex items-center gap-2">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color }}
              />
              <span className="font-medium">{entry.name ?? entry.dataKey}:</span>
              <span className="font-bold">{entry.value}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  };
}
