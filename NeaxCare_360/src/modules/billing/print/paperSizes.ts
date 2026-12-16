export type PaperKind = 'thermal' | 'standard';

export type PaperSizeId = '58mm' | '80mm' | 'a5' | 'a4' | 'letter' | 'system';

export interface PaperSizeOption {
  id: PaperSizeId;
  label: string;
  kind: PaperKind;
  /** CSS @page size. "auto" lets the printer driver choose. */
  pageSize: string;
  /** Content width used by the on-screen preview, in millimetres. */
  previewWidthMm: number;
  marginMm: number;
}

export const PAPER_SIZE_OPTIONS: PaperSizeOption[] = [
  { id: '58mm', label: 'Thermal 58 mm', kind: 'thermal', pageSize: '58mm auto', previewWidthMm: 58, marginMm: 2 },
  { id: '80mm', label: 'Thermal 80 mm', kind: 'thermal', pageSize: '80mm auto', previewWidthMm: 80, marginMm: 2.5 },
  { id: 'a5', label: 'A5', kind: 'standard', pageSize: 'A5', previewWidthMm: 148, marginMm: 8 },
  { id: 'a4', label: 'A4', kind: 'standard', pageSize: 'A4', previewWidthMm: 210, marginMm: 12 },
  { id: 'letter', label: 'Letter', kind: 'standard', pageSize: 'letter', previewWidthMm: 216, marginMm: 12 },
  { id: 'system', label: 'Printer default', kind: 'standard', pageSize: 'auto', previewWidthMm: 210, marginMm: 12 },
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
