export const formatNumberIN = (value: number) => {
  const n = Number(value);
  return new Intl.NumberFormat('en-IN').format(Number.isFinite(n) ? n : 0);
};

export const formatCurrencyINR = (value: number, fractionDigits = 0) => {
  const safeVal = isNaN(value) ? 0 : Math.max(0, Math.abs(value));
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(safeVal);
};

export function formatChartDateLabel(label: string): string {
  const date = new Date(label);
  if (Number.isNaN(date.getTime())) return label;
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export function toISODateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthRange(): { start_date: string; end_date: string } {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  return {
    start_date: toISODateString(start),
    end_date: toISODateString(now),
  };
}

export function formatLabelText(label: string): string {
  if (!label) return '';
  return String(label)
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatPeriodDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatPercent(value: number, fractionDigits = 1): string {
  const n = Number(value);
  return `${(Number.isFinite(n) ? n : 0).toFixed(fractionDigits)}%`;
}

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  hi: 'Hindi',
  mr: 'Marathi',
  ta: 'Tamil',
  te: 'Telugu',
  kn: 'Kannada',
  bn: 'Bengali',
  gu: 'Gujarati',
};

export function formatLanguageCode(code: string): string {
  if (!code) return '';
  const normalized = String(code).toLowerCase();
  return LANGUAGE_LABELS[normalized] ?? String(code).toUpperCase();
}
