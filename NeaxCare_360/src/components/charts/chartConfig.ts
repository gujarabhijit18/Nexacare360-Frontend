export const CHART_ANIMATION_DURATION = 300;

export const CHART_HEIGHT_DEFAULT = 208;
export const CHART_HEIGHT_LARGE = 256;

export const chartMargins = {
  default: { top: 10, right: 12, left: -12, bottom: 0 },
  withLegend: { top: 36, right: 12, left: -12, bottom: 0 },
};

export function getChartHeightClass(size: 'default' | 'large' = 'default') {
  return size === 'large' ? 'h-64 min-h-[256px]' : 'h-52 min-h-[208px]';
}

/** Safe for SVG/CSS url(#id) references — strips characters like parentheses. */
export function sanitizeChartGradientId(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export const APPOINTMENT_TREND_COLOR = '#667EEA';
