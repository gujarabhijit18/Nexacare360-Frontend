import type { PaperSizeOption } from './paperSizes';

/** Print stylesheet shared by the on-screen preview safety net and the print iframe. */
export function buildBillPrintCss(paper: PaperSizeOption): string {
  const thermal = paper.kind === 'thermal';
  return `
    @page {
      size: ${paper.pageSize};
      margin: ${paper.marginMm}mm;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #111827;
      font-family: "Segoe UI", Roboto, "Noto Sans", Arial, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    * { box-sizing: border-box; }
    .bill-print-root {
      width: 100%;
      max-width: 100%;
      margin: 0;
      background: #ffffff;
      color: #111827;
      overflow: visible;
      box-shadow: none !important;
    }
    .bill-sheet {
      width: 100%;
      height: auto;
      min-height: 0;
      overflow: visible;
    }
    .bill-sheet img { max-width: 72px; max-height: 72px; object-fit: contain; }
    .bill-rule { border: 0; border-top: 1px dashed #9ca3af; margin: 8px 0; }
    .bill-item, .bill-summary, .bill-footer, tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .bill-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    .bill-table th, .bill-table td {
      overflow-wrap: anywhere;
      word-break: break-word;
      vertical-align: top;
    }
    .bill-table thead { display: table-header-group; }
    .bill-table tfoot { display: table-footer-group; }
    .bill-desc { overflow-wrap: anywhere; word-break: break-word; white-space: normal; }
    ${thermal ? `
      .bill-sheet { font-size: 11px; line-height: 1.35; }
      .bill-hospital { font-size: 14px; }
      .bill-table { font-size: 10px; }
      .bill-table th, .bill-table td { padding: 3px 2px; }
    ` : `
      .bill-sheet { font-size: 12px; line-height: 1.45; }
      .bill-hospital { font-size: 20px; }
      .bill-table th, .bill-table td { padding: 6px 8px; }
    `}
  `;
}

/** Hides the application shell when the user prints while the preview is open. */
export const APP_PRINT_GUARD_CSS = `
  @media print {
    body > *:not(:has(.bill-print-root)) { display: none !important; }
    [data-radix-dialog-overlay],
    .bill-preview-chrome,
    [data-radix-dialog-content] > button {
      display: none !important;
    }
    [data-radix-dialog-content] {
      position: static !important;
      transform: none !important;
      inset: auto !important;
      width: auto !important;
      max-width: none !important;
      max-height: none !important;
      overflow: visible !important;
      padding: 0 !important;
      margin: 0 !important;
      border: 0 !important;
      box-shadow: none !important;
      background: #ffffff !important;
      border-radius: 0 !important;
    }
    .bill-print-root {
      position: static !important;
      width: 100% !important;
      max-height: none !important;
      overflow: visible !important;
      box-shadow: none !important;
      background: #ffffff !important;
    }
  }
`;
