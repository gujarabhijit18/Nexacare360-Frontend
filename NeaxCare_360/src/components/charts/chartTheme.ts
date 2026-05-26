import { chartColorsLight, chartSeriesLight } from './chartThemeLight';

export const chartColors = {
  primary: '#3b82f6',
  secondary: '#22d3ee',
  accent: '#a78bfa',
  grid: 'rgba(255,255,255,0.06)',
  text: '#94a3b8',
  predicted: '#22d3ee',
  actual: '#3b82f6',
  tooltipBg: '#0b0f19',
  tooltipBorder: 'rgba(255,255,255,0.1)',
  tooltipText: '#ffffff',
};

export const chartSeriesDark = [
  '#3b82f6',
  '#22d3ee',
  '#a78bfa',
  '#10b981',
  '#f59e0b',
  '#f43f5e',
  '#6366f1',
];

export type ChartThemeVariant = 'light' | 'dark';

export function getChartTheme(variant: ChartThemeVariant = 'dark') {
  if (variant === 'light') {
    return { colors: chartColorsLight, series: chartSeriesLight };
  }
  return { colors: chartColors, series: chartSeriesDark };
}
