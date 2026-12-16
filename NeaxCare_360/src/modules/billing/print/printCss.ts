import type { PaperSizeOption } from './paperSizes';

/**
 * Self-contained layout stylesheet shared by the on-screen preview and the print iframe.
 * Does not depend on external Tailwind utilities so iframe printing matches preview 1:1.
 */
export function buildBillDocumentCss(paper: PaperSizeOption): string {
  const isThermal = paper.kind === 'thermal';
  const is58 = paper.id === '58mm';
  const isA5 = paper.id === 'a5';

  const baseFont = is58 ? '8.5px' : isThermal ? '9.8px' : isA5 ? '8.5pt' : '9.75pt';
  const baseLine = is58 ? '1.3' : isThermal ? '1.36' : isA5 ? '1.35' : '1.42';
  const brandSize = is58 ? '11.5px' : isThermal ? '13.5px' : isA5 ? '12pt' : '14pt';
  const titleSize = is58 ? '10px' : isThermal ? '11.5px' : isA5 ? '11pt' : '12.5pt';
  const metaFont = is58 ? '8px' : isThermal ? '9px' : isA5 ? '7.75pt' : '8.75pt';
  const tableFont = is58 ? '8px' : isThermal ? '9px' : isA5 ? '8pt' : '9pt';
  const cellPad = isA5 ? '4px 5px' : '6px 8px';

  return `
    .bill-print-root,
    .bill-print-root * {
      box-sizing: border-box;
    }
    .bill-print-root {
      color: #111827;
      background: #ffffff;
      font-family: "Segoe UI", Roboto, "Noto Sans", Arial, sans-serif;
      font-size: ${baseFont};
      line-height: ${baseLine};
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .bill-sheet {
      width: 100%;
      height: auto;
      min-height: 0;
      overflow: visible;
      color: #111827;
    }
    .bill-desc {
      overflow-wrap: anywhere;
      word-break: break-word;
      white-space: normal;
    }
    .bill-mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-variant-numeric: tabular-nums;
    }
    .bill-rule {
      border: 0;
      border-top: 1px dashed #9ca3af;
      margin: ${is58 ? '5px 0' : '7px 0'};
    }
    .bill-item,
    .bill-summary,
    .bill-footer,
    .bill-patient-box,
    .bill-info-grid,
    tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    /* ---------------- Standard Tax Invoice (A5 / A4 / Letter / Default) ---------------- */
    .inv-brand-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: ${isA5 ? '8px' : '14px'};
      padding-bottom: ${isA5 ? '5px' : '7px'};
      border-bottom: 1.5px solid #e2e8f0;
      margin-bottom: ${isA5 ? '5px' : '7px'};
    }
    .inv-brand-left {
      display: flex;
      align-items: center;
      gap: ${isA5 ? '7px' : '10px'};
      min-width: 0;
      flex: 1;
    }
    .inv-logo {
      display: block;
      max-height: ${isA5 ? '30px' : '42px'};
      max-width: ${isA5 ? '76px' : '108px'};
      width: auto;
      height: auto;
      object-fit: contain;
      flex-shrink: 0;
    }
    .inv-hospital-name {
      margin: 0;
      font-size: ${brandSize};
      font-weight: 800;
      line-height: 1.15;
      color: #0f172a;
      overflow-wrap: anywhere;
    }
    .inv-brand-right {
      display: flex;
      align-items: center;
      gap: ${isA5 ? '6px' : '10px'};
      flex-shrink: 0;
      text-align: right;
    }
    .inv-tax-heading {
      font-size: ${titleSize};
      font-weight: 800;
      color: #1e293b;
      letter-spacing: 0.04em;
      line-height: 1.15;
      white-space: nowrap;
    }
    .inv-tax-sub {
      font-size: ${isA5 ? '7pt' : '8pt'};
      color: #64748b;
      margin-top: 1px;
      white-space: nowrap;
    }
    .inv-nabh-logo {
      display: block;
      max-height: ${isA5 ? '30px' : '42px'};
      max-width: ${isA5 ? '46px' : '64px'};
      width: auto;
      height: auto;
      object-fit: contain;
      flex-shrink: 0;
    }

    /* Two-column Doctor Information | Hospital Information */
    .inv-doc-hosp-box {
      display: grid;
      grid-template-columns: 1.15fr 1fr;
      border: 1px solid #94a3b8;
      margin-bottom: ${isA5 ? '5px' : '7px'};
      font-size: ${metaFont};
      line-height: 1.35;
    }
    .inv-doc-col {
      padding: ${isA5 ? '4px 6px' : '6px 9px'};
      border-right: 1px solid #cbd5e1;
      min-width: 0;
    }
    .inv-hosp-col {
      padding: ${isA5 ? '4px 6px' : '6px 9px'};
      min-width: 0;
    }
    .inv-col-heading {
      font-size: ${isA5 ? '7pt' : '7.5pt'};
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #334155;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 2px;
      margin-bottom: 4px;
    }
    .inv-doc-name {
      font-weight: 700;
      font-size: ${isA5 ? '8.25pt' : '9.25pt'};
      color: #0f172a;
    }
    .inv-doc-role {
      text-transform: uppercase;
      color: #1e293b;
      margin-top: 1px;
    }
    .inv-meta-line {
      margin-top: 1.5px;
      color: #1e293b;
      overflow-wrap: anywhere;
    }

    /* Patient + QR + Invoice Box */
    .bill-patient-box {
      border: 1px solid #1e293b;
      padding: ${isA5 ? '5px 6px' : '6px 9px'};
      margin-bottom: ${isA5 ? '7px' : '10px'};
      font-size: ${metaFont};
      line-height: 1.35;
    }
    .inv-patient-grid {
      display: flex;
      align-items: flex-start;
      gap: ${isA5 ? '6px' : '9px'};
    }
    .inv-qr-wrap {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      padding-top: 2px;
    }
    .inv-qr-svg {
      display: block;
      width: ${isA5 ? '34px' : '42px'};
      height: ${isA5 ? '34px' : '42px'};
    }
    .inv-pat-cols {
      display: grid;
      grid-template-columns: 1.2fr 1fr;
      gap: ${isA5 ? '6px' : '12px'};
      flex: 1;
      min-width: 0;
    }
    .inv-pat-col {
      min-width: 0;
    }
    .inv-status-paid {
      color: #15803d;
      font-weight: 700;
    }
    .inv-status-unpaid {
      color: #dc2626;
      font-weight: 700;
    }

    /* Billed Items Table */
    .inv-section-heading {
      font-size: ${isA5 ? '9pt' : '10.5pt'};
      font-weight: 700;
      color: #0f172a;
      margin: ${isA5 ? '4px 0 4px' : '6px 0 6px'};
      padding-bottom: 2px;
      border-bottom: 1px solid #cbd5e1;
    }
    .bill-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      font-size: ${tableFont};
      margin-bottom: ${isA5 ? '8px' : '12px'};
    }
    .bill-table thead {
      display: table-header-group;
    }
    .bill-table tfoot {
      display: table-footer-group;
    }
    .bill-table th {
      background: #f8fafc;
      color: #0f172a;
      font-weight: 700;
      border: 1px solid #1e293b;
      padding: ${cellPad};
      text-align: left;
      overflow-wrap: anywhere;
      word-break: break-word;
      vertical-align: middle;
    }
    .bill-table td {
      border-bottom: 1px solid #e2e8f0;
      border-left: 1px solid #e2e8f0;
      border-right: 1px solid #e2e8f0;
      padding: ${cellPad};
      vertical-align: top;
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    .bill-table .num,
    .bill-table th.num {
      text-align: right;
    }
    .bill-table .ctr,
    .bill-table th.ctr {
      text-align: center;
    }
    .inv-item-sub {
      font-size: ${isA5 ? '7pt' : '7.75pt'};
      color: #64748b;
      margin-top: 1px;
    }

    /* Summary & Notes Row */
    .bill-summary {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: ${isA5 ? '10px' : '18px'};
      align-items: start;
      margin-top: 4px;
    }
    .inv-notes-title {
      font-weight: 700;
      color: #334155;
      font-size: ${metaFont};
      margin-bottom: 3px;
    }
    .inv-notes-box {
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      border-radius: 4px;
      padding: ${isA5 ? '5px 7px' : '7px 10px'};
      font-size: ${metaFont};
      color: #334155;
      min-height: 28px;
      overflow-wrap: anywhere;
    }
    .inv-pay-meta {
      margin-top: 6px;
      font-size: ${metaFont};
      color: #334155;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .inv-totals-box {
      border: 1px solid #334155;
      padding: ${isA5 ? '4px 7px' : '6px 10px'};
      background: #ffffff;
    }
    .inv-total-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 8px;
      padding: ${isA5 ? '2px 0' : '3px 0'};
      font-size: ${tableFont};
      color: #0f172a;
    }
    .inv-total-row--grand {
      border-top: 1.5px solid #0f172a;
      border-bottom: 1.5px solid #0f172a;
      margin: ${isA5 ? '3px 0' : '5px 0'};
      padding: ${isA5 ? '4px 0' : '5px 0'};
      font-size: ${isA5 ? '9.5pt' : '11pt'};
      font-weight: 800;
      color: #1e3a8a;
    }
    .inv-total-row--bold {
      font-weight: 700;
    }

    /* Footer */
    .bill-footer {
      margin-top: ${isA5 ? '10px' : '16px'};
      border-top: 1.5px solid #cbd5e1;
      padding-top: ${isA5 ? '5px' : '8px'};
      text-align: center;
      font-size: ${metaFont};
      color: #475569;
    }
    .bill-footer-thanks {
      font-weight: 700;
      color: #1e293b;
      margin-bottom: 2px;
    }
    .bill-footer-disclaimer {
      font-style: italic;
      color: #64748b;
      font-size: ${is58 ? '7px' : isThermal ? '8px' : '8pt'};
    }

    /* ---------------- Thermal Receipt (58 mm & 80 mm) ---------------- */
    .th-header {
      text-align: center;
      margin-bottom: ${is58 ? '3px' : '4px'};
    }
    .th-logo {
      display: block;
      margin: 0 auto 3px;
      max-height: ${is58 ? '26px' : '34px'};
      max-width: ${is58 ? '64px' : '86px'};
      width: auto;
      height: auto;
      object-fit: contain;
    }
    .th-hospital {
      margin: 0;
      font-size: ${brandSize};
      font-weight: 800;
      color: #0f172a;
      line-height: 1.2;
      overflow-wrap: anywhere;
    }
    .th-subline {
      margin: 1.5px 0 0;
      font-size: ${is58 ? '7.5px' : '8.5px'};
      color: #475569;
      overflow-wrap: anywhere;
    }
    .th-title-band {
      text-align: center;
      padding: 1px 0;
    }
    .th-title {
      font-size: ${is58 ? '9.5px' : '11px'};
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      margin: 0;
    }
    .th-title-sub {
      font-size: ${is58 ? '7px' : '8px'};
      color: #64748b;
      margin: 1px 0 0;
    }
    .th-kv-list {
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: ${is58 ? '1.5px' : '2px'};
      font-size: ${is58 ? '8px' : '9px'};
    }
    .th-kv-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 6px;
    }
    .th-kv-label {
      color: #475569;
      flex-shrink: 0;
    }
    .th-kv-val {
      margin: 0;
      text-align: right;
      font-weight: 600;
      color: #0f172a;
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    .th-section-label {
      text-align: center;
      font-size: ${is58 ? '8px' : '9px'};
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      margin: 0 0 3px;
    }
    .th-item {
      border-bottom: 1px dashed #cbd5e1;
      padding: ${is58 ? '3px 0' : '4px 0'};
      font-size: ${is58 ? '8px' : '9px'};
    }
    .th-item:last-child {
      border-bottom: 0;
    }
    .th-item-title {
      font-weight: 700;
      color: #0f172a;
      margin: 0;
      overflow-wrap: anywhere;
    }
    .th-item-type {
      font-size: ${is58 ? '7px' : '8px'};
      color: #64748b;
      margin: 0.5px 0 0;
    }
    .th-item-nums {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 4px;
      margin-top: 2px;
      font-size: ${is58 ? '7.5px' : '8.5px'};
    }
    .th-item-tax {
      text-align: right;
      font-size: ${is58 ? '7px' : '8px'};
      color: #64748b;
      margin-top: 1px;
    }
    .th-summary-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 6px;
      font-size: ${is58 ? '8.5px' : '9.5px'};
      padding: 1px 0;
    }
    .th-summary-grand {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 6px;
      border-top: 1px dashed #334155;
      border-bottom: 1px dashed #334155;
      margin: 3px 0;
      padding: 3px 0;
      font-size: ${is58 ? '10px' : '11.5px'};
      font-weight: 800;
    }
    .th-notes {
      margin-top: 4px;
      padding: 3px 5px;
      border: 1px dashed #cbd5e1;
      font-size: ${is58 ? '7.5px' : '8.5px'};
      color: #334155;
      overflow-wrap: anywhere;
    }
    .th-qr-block {
      margin-top: 5px;
      display: flex;
      justify-content: center;
    }
    .th-qr-svg {
      width: ${is58 ? '32px' : '38px'};
      height: ${is58 ? '32px' : '38px'};
    }
    .th-empty {
      text-align: center;
      padding: 8px 4px;
      color: #64748b;
    }
  `;
}

/** Print stylesheet used by the hidden print iframe. */
export function buildBillPrintCss(paper: PaperSizeOption): string {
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
    .bill-print-root {
      width: 100%;
      max-width: 100%;
      margin: 0;
      padding: 0 !important;
      box-shadow: none !important;
    }
    ${buildBillDocumentCss(paper)}
  `;
}

/** Preview stylesheet injected inside BillPreviewDialog so preview matches print/PDF layout. */
export function buildBillPreviewCss(paper: PaperSizeOption): string {
  return buildBillDocumentCss(paper);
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
      max-width: none !important;
      min-height: 0 !important;
      padding: 0 !important;
      max-height: none !important;
      overflow: visible !important;
      box-shadow: none !important;
      background: #ffffff !important;
    }
  }
`;
