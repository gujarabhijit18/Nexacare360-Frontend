export type PaperKind = 'thermal' | 'standard';

export type PaperSizeId = '58mm' | '80mm' | 'a5' | 'a4' | 'letter' | 'system';

export interface PaperSizeOption {
  id: PaperSizeId;
  label: string;
  kind: PaperKind;
  /** CSS @page size. "auto" lets the printer driver choose. */
  pageSize: string;
  /** Exact page width in millimetres (nominal 210 mm for on-screen Printer Default preview). */
  previewWidthMm: number;
  /** Exact page height in millimetres, or null for content-based thermal / system-configured size. */
  heightMm: number | null;
  marginMm: number;
  /** Human-readable paper dimensions shown in the preview toolbar. */
  dimensionLabel: string;
}

export const PAPER_SIZE_OPTIONS: PaperSizeOption[] = [
  {
    id: '58mm',
    label: 'Thermal 58 mm',
    kind: 'thermal',
    pageSize: '58mm auto',
    previewWidthMm: 58,
    heightMm: null,
    marginMm: 2,
    dimensionLabel: '58 mm × content height',
  },
  {
    id: '80mm',
    label: 'Thermal 80 mm',
    kind: 'thermal',
    pageSize: '80mm auto',
    previewWidthMm: 80,
    heightMm: null,
    marginMm: 2.5,
    dimensionLabel: '80 mm × content height',
  },
  {
    id: 'a5',
    label: 'A5',
    kind: 'standard',
    pageSize: 'A5',
    previewWidthMm: 148,
    heightMm: 210,
    marginMm: 8,
    dimensionLabel: '148 × 210 mm',
  },
  {
    id: 'a4',
    label: 'A4',
    kind: 'standard',
    pageSize: 'A4',
    previewWidthMm: 210,
    heightMm: 297,
    marginMm: 12,
    dimensionLabel: '210 × 297 mm',
  },
  {
    id: 'letter',
    label: 'Letter',
    kind: 'standard',
    pageSize: 'letter',
    previewWidthMm: 215.9,
    heightMm: 279.4,
    marginMm: 12,
    dimensionLabel: '215.9 × 279.4 mm',
  },
  {
    id: 'system',
    label: 'Printer Default',
    kind: 'standard',
    pageSize: 'auto',
    previewWidthMm: 210,
    heightMm: null,
    marginMm: 12,
    dimensionLabel: 'System / printer configured',
  },
];

const STORAGE_KEY = 'nexacare.billing.paperSize';

export function getPaperSize(id: string | null | undefined): PaperSizeOption {
  return PAPER_SIZE_OPTIONS.find((option) => option.id === id) ?? PAPER_SIZE_OPTIONS[3];
}

export function readStoredPaperSize(): PaperSizeOption {
  try {
    return getPaperSize(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return getPaperSize('a4');
  }
}

export function storePaperSize(id: PaperSizeId) {
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* preference is optional */
  }
}
