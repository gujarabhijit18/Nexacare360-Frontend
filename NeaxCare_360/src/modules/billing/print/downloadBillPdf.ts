import type { jsPDF as JsPdfDoc } from 'jspdf';
import type { BillPrintModel } from './billPrintModel';
import { formatInr } from './billPrintModel';
import type { PaperSizeOption } from './paperSizes';
import { buildQrMatrix } from './qrMatrix';

type AutoTableFn = typeof import('jspdf-autotable').default;
type JsPdfWithAutoTable = JsPdfDoc & { lastAutoTable?: { finalY?: number } };

function inrForPdf(amount: number): string {
  return formatInr(amount).replace(/\u20B9/g, 'Rs.');
}

function triggerDownload(blob: Blob, filename: string) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function blobLooksLikePdf(blob: Blob | null | undefined): Promise<boolean> {
  if (!blob || blob.size < 5) return false;
  const type = (blob.type || '').toLowerCase();
  if (type.includes('html') || type.includes('json') || type.startsWith('text/')) return false;
  const head = await blob.slice(0, 5).text();
  return head.startsWith('%PDF');
}

interface LoadedPdfImage {
  dataUrl: string;
  width: number;
  height: number;
}

const imageCache = new Map<string, LoadedPdfImage | null>();

async function loadImageForPdf(url: string): Promise<LoadedPdfImage | null> {
  const cleanUrl = url.trim();
  if (!cleanUrl || typeof window === 'undefined' || typeof Image === 'undefined') return null;
  if (imageCache.has(cleanUrl)) return imageCache.get(cleanUrl) ?? null;

  try {
    let srcUrl = cleanUrl;
    let revokeSrc = false;

    if (!cleanUrl.startsWith('data:image/')) {
      const headers: Record<string, string> = {};
      try {
        const token =
          window.localStorage.getItem('access_token') ||
          window.localStorage.getItem('token') ||
          '';
        if (token && cleanUrl.startsWith('/')) {
          headers.Authorization = `Bearer ${token}`;
        }
      } catch {
        /* optional auth header */
      }

      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? window.setTimeout(() => controller.abort(), 2500) : null;
      try {
        const response = await fetch(cleanUrl, {
          headers,
          signal: controller?.signal,
        });
        if (!response.ok) {
          imageCache.set(cleanUrl, null);
          return null;
        }
        const blob = await response.blob();
        if (!blob.type.startsWith('image/')) {
          imageCache.set(cleanUrl, null);
          return null;
        }
        srcUrl = window.URL.createObjectURL(blob);
        revokeSrc = true;
      } finally {
        if (timer != null) window.clearTimeout(timer);
      }
    }

    const loaded = await new Promise<LoadedPdfImage | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const timeout = window.setTimeout(() => {
        if (revokeSrc) window.URL.revokeObjectURL(srcUrl);
        resolve(null);
      }, 2500);
      img.onload = () => {
        window.clearTimeout(timeout);
        try {
          const w = img.naturalWidth || img.width || 100;
          const h = img.naturalHeight || img.height || 100;
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            if (revokeSrc) window.URL.revokeObjectURL(srcUrl);
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/png');
          if (revokeSrc) window.URL.revokeObjectURL(srcUrl);
          resolve({ dataUrl, width: w, height: h });
        } catch {
          if (revokeSrc) window.URL.revokeObjectURL(srcUrl);
          resolve(null);
        }
      };
      img.onerror = () => {
        window.clearTimeout(timeout);
        if (revokeSrc) window.URL.revokeObjectURL(srcUrl);
        resolve(null);
      };
      img.src = srcUrl;
    });

    imageCache.set(cleanUrl, loaded);
    return loaded;
  } catch {
    imageCache.set(cleanUrl, null);
    return null;
  }
}

function fitImageBox(img: LoadedPdfImage, maxW: number, maxH: number): { w: number; h: number } {
  const ratio = Math.min(maxW / img.width, maxH / img.height);
  return { w: img.width * ratio, h: img.height * ratio };
}

function drawQrVector(doc: JsPdfDoc, payload: string, x: number, y: number, sizeMm: number) {
  const matrix = buildQrMatrix(payload);
  if (!matrix) return;
  const cellSize = sizeMm / matrix.size;
  doc.setFillColor(255, 255, 255);
  doc.rect(x, y, sizeMm, sizeMm, 'F');
  doc.setFillColor(17, 24, 39);
  for (const [mx, my] of matrix.cells) {
    doc.rect(x + mx * cellSize, y + my * cellSize, cellSize, cellSize, 'F');
  }
}

function drawDashedRule(doc: JsPdfDoc, x1: number, x2: number, y: number) {
  doc.setDrawColor(156, 163, 175);
  doc.setLineWidth(0.2);
  const dashDoc = doc as JsPdfDoc & { setLineDashPattern?: (dashArray: number[], dashPhase: number) => void };
  if (typeof dashDoc.setLineDashPattern === 'function') {
    dashDoc.setLineDashPattern([1, 1], 0);
  }
  doc.line(x1, y, x2, y);
  if (typeof dashDoc.setLineDashPattern === 'function') {
    dashDoc.setLineDashPattern([], 0);
  }
}

function renderThermalPdf(
  doc: JsPdfDoc,
  model: BillPrintModel,
  paper: PaperSizeOption,
  logo: LoadedPdfImage | null,
): number {
  const is58 = paper.id === '58mm';
  const margin = paper.marginMm;
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - margin * 2;
  const centerX = pageWidth / 2;

  const fsTitle = is58 ? 8.5 : 10;
  const fsSub = is58 ? 6.2 : 7.4;
  const fsBody = is58 ? 6.6 : 7.8;
  const lhBody = is58 ? 2.9 : 3.4;
  const lhSub = is58 ? 2.6 : 3.1;

  let y = margin + 1;

  if (logo) {
    const box = fitImageBox(logo, is58 ? 16 : 22, is58 ? 8 : 11);
    doc.addImage(logo.dataUrl, 'PNG', centerX - box.w / 2, y, box.w, box.h);
    y += box.h + 1.8;
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(fsTitle);
  const hospLines = doc.splitTextToSize(model.hospital.name || 'Hospital', contentWidth);
  doc.text(hospLines, centerX, y + 2.2, { align: 'center' });
  y += hospLines.length * (is58 ? 3.3 : 3.9) + 0.8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fsSub);
  doc.setTextColor(71, 85, 105);
  const contactLine = [model.hospital.phone, model.hospital.email].filter(Boolean).join(' | ');
  for (const text of [
    model.hospital.address,
    contactLine,
    model.hospital.gstin ? `GSTIN: ${model.hospital.gstin}` : '',
  ].filter(Boolean)) {
    const lines = doc.splitTextToSize(text, contentWidth);
    doc.text(lines, centerX, y + 1.8, { align: 'center' });
    y += lines.length * lhSub;
  }

  y += 1.5;
  drawDashedRule(doc, margin, pageWidth - margin, y);
  y += 3.2;

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(is58 ? 7.8 : 9);
  doc.text('TAX INVOICE', centerX, y, { align: 'center' });
  y += is58 ? 2.8 : 3.3;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fsSub);
  doc.setTextColor(100, 116, 139);
  doc.text('Original for Recipient', centerX, y, { align: 'center' });
  y += 2;
  drawDashedRule(doc, margin, pageWidth - margin, y);
  y += 3;

  const drawKv = (label: string, value: string, bold = false) => {
    if (!value) return;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fsBody);
    doc.setTextColor(71, 85, 105);
    const labelW = doc.getTextWidth(label) + 2;
    doc.text(label, margin, y);
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setTextColor(15, 23, 42);
    const maxValW = Math.max(16, contentWidth - labelW);
    const wrapped = doc.splitTextToSize(value, maxValW);
    doc.text(wrapped, pageWidth - margin, y, { align: 'right' });
    y += wrapped.length * lhBody;
  };

  const hasDoctor = Boolean(
    model.doctor.name ||
      model.doctor.designation ||
      model.doctor.qualification ||
      model.doctor.registrationNumber,
  );
  if (hasDoctor) {
    drawKv('Doctor:', model.doctor.name, true);
    drawKv('Dept / Spec.:', model.doctor.designation);
    drawKv('Qualification:', model.doctor.qualification);
    drawKv('Reg. No.:', model.doctor.registrationNumber);
    drawDashedRule(doc, margin, pageWidth - margin, y - 0.8);
    y += 2.2;
  }

  const patientDisplay = [
    model.patientHeaderName || model.patientName,
    model.patientAge,
    model.patientGender,
  ]
    .filter(Boolean)
    .join(', ');

  drawKv('Invoice No:', model.invoiceNumber, true);
  drawKv('Date:', model.invoiceDateTime || model.invoiceDate || '—');
  if (model.dueDate) drawKv('Due Date:', model.dueDate);
  drawKv('Patient:', patientDisplay, true);
  drawKv('Patient ID:', model.patientId);
  if (model.patientPhone) drawKv('Mobile:', model.patientPhone);
  if (model.patientEmail) drawKv('Email:', model.patientEmail);
  if (model.patientAddress) drawKv('Address:', model.patientAddress);
  if (model.consultationDateTime) drawKv('Consult:', model.consultationDateTime);
  drawKv('Status:', model.paymentStatus, true);

  drawDashedRule(doc, margin, pageWidth - margin, y - 0.5);
  y += 2.8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(is58 ? 7 : 8);
  doc.setTextColor(15, 23, 42);
  doc.text('BILLED ITEMS', centerX, y, { align: 'center' });
  y += 3.2;

  if (model.items.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fsBody);
    doc.setTextColor(100, 116, 139);
    doc.text('No billing items on this invoice.', centerX, y, { align: 'center' });
    y += 4;
  } else {
    model.items.forEach((item, index) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(fsBody);
      doc.setTextColor(15, 23, 42);
      const titleLines = doc.splitTextToSize(`${index + 1}. ${item.description}`, contentWidth);
      doc.text(titleLines, margin, y);
      y += titleLines.length * lhBody;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(fsSub);
      doc.setTextColor(100, 116, 139);
      doc.text(item.itemType || 'Service', margin, y);
      y += lhSub;

      doc.setTextColor(15, 23, 42);
      const leftPart = `${item.quantity} x ${inrForPdf(item.rate)} | Tax ${item.taxPercent}%`;
      const rightPart = inrForPdf(item.lineTotal);
      doc.text(leftPart, margin, y);
      doc.setFont('helvetica', 'bold');
      doc.text(rightPart, pageWidth - margin, y, { align: 'right' });
      y += lhSub;

      if (item.taxAmount > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(100, 116, 139);
        doc.text(`Tax Amt: ${inrForPdf(item.taxAmount)}`, pageWidth - margin, y, { align: 'right' });
        y += lhSub;
      }

      if (index < model.items.length - 1) {
        drawDashedRule(doc, margin, pageWidth - margin, y - 0.6);
        y += 2.2;
      }
    });
  }

  y += 0.8;
  drawDashedRule(doc, margin, pageWidth - margin, y);
  y += 3;

  drawKv('Subtotal:', inrForPdf(model.subtotal));
  drawKv(
    `Discount${model.discountPercent > 0 ? ` (${model.discountPercent}%)` : ''}:`,
    `-${inrForPdf(model.discountAmount)}`,
  );
  drawKv(
    `GST${model.gstRate > 0 ? ` (${model.gstRate}%)` : ''}:`,
    inrForPdf(model.gstAmount),
  );
  if (model.otherTaxAmount > 0) {
    drawKv('Other Tax:', inrForPdf(model.otherTaxAmount));
  }

  drawDashedRule(doc, margin, pageWidth - margin, y - 1);
  y += 2.2;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(is58 ? 8 : 9.2);
  doc.setTextColor(15, 23, 42);
  doc.text('Grand Total:', margin, y);
  doc.text(inrForPdf(model.payableAmount), pageWidth - margin, y, { align: 'right' });
  y += 2.4;
  drawDashedRule(doc, margin, pageWidth - margin, y);
  y += 3;

  drawKv('Amount Paid:', inrForPdf(model.paidAmount));
  drawKv('Balance Due:', inrForPdf(model.balanceAmount), true);
  if (model.paymentMode) drawKv('Payment Mode:', model.paymentMode);

  if (model.notes) {
    y += 0.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fsSub);
    doc.setTextColor(51, 65, 85);
    const noteLines = doc.splitTextToSize(`Notes: ${model.notes}`, contentWidth - 3);
    const boxH = noteLines.length * lhSub + 2.5;
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, y - 2, contentWidth, boxH);
    doc.text(noteLines, margin + 1.5, y + 0.5);
    y += boxH + 1.5;
  }

  if (model.qrPayload) {
    const qrSize = is58 ? 11 : 13;
    drawQrVector(doc, model.qrPayload, centerX - qrSize / 2, y, qrSize);
    y += qrSize + 2.5;
  }

  y += 1;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(fsSub);
  doc.setTextColor(30, 41, 59);
  const thanksLines = doc.splitTextToSize(
    `Thank you for choosing ${model.hospital.name || 'our hospital'}! Wish you good health!`,
    contentWidth,
  );
  doc.text(thanksLines, centerX, y, { align: 'center' });
  y += thanksLines.length * lhSub + 0.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(is58 ? 5.6 : 6.5);
  doc.setTextColor(100, 116, 139);
  const discLines = doc.splitTextToSize(
    'This is a computer-generated invoice and does not require a physical signature.',
    contentWidth,
  );
  doc.text(discLines, centerX, y, { align: 'center' });
  y += discLines.length * (is58 ? 2.3 : 2.7);

  return y;
}

async function renderStandardPdf(
  doc: JsPdfWithAutoTable,
  autoTable: AutoTableFn,
  model: BillPrintModel,
  paper: PaperSizeOption,
  logo: LoadedPdfImage | null,
  nabhLogo: LoadedPdfImage | null,
) {
  const isA5 = paper.id === 'a5';
  const margin = paper.marginMm;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - margin * 2;
  const s = isA5 ? 0.84 : 1;

  let y = margin;

  // 1. Top Branding Row
  const rightMetaW = isA5 ? 36 : 48;
  const nabhW = nabhLogo ? (isA5 ? 11 : 14) : 0;
  let brandLeftX = margin;
  let brandHeaderH = isA5 ? 10 : 12;

  if (logo) {
    const logoBox = fitImageBox(logo, isA5 ? 20 : 28, isA5 ? 10 : 13);
    doc.addImage(logo.dataUrl, 'PNG', brandLeftX, y, logoBox.w, logoBox.h);
    brandLeftX += logoBox.w + 3;
    brandHeaderH = Math.max(brandHeaderH, logoBox.h);
  }

  const maxHospTitleW = Math.max(40, contentWidth - (brandLeftX - margin) - rightMetaW - nabhW - 4);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isA5 ? 11 : 13.5);
  doc.setTextColor(15, 23, 42);
  const hospTitleLines = doc.splitTextToSize(model.hospital.name || 'Hospital', maxHospTitleW);
  doc.text(hospTitleLines, brandLeftX, y + 4.5);
  brandHeaderH = Math.max(brandHeaderH, hospTitleLines.length * (isA5 ? 4.4 : 5.2) + 1.5);

  const taxTextX = pageWidth - margin - (nabhLogo ? nabhW + 2.5 : 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isA5 ? 10.5 : 12.5);
  doc.setTextColor(30, 41, 59);
  doc.text('TAX INVOICE', taxTextX, y + 4, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(isA5 ? 6.8 : 7.8);
  doc.setTextColor(100, 116, 139);
  doc.text('Original for Recipient', taxTextX, y + 7.5, { align: 'right' });

  if (nabhLogo) {
    const nabhBox = fitImageBox(nabhLogo, nabhW, isA5 ? 10 : 13);
    doc.addImage(nabhLogo.dataUrl, 'PNG', pageWidth - margin - nabhBox.w, y, nabhBox.w, nabhBox.h);
    brandHeaderH = Math.max(brandHeaderH, nabhBox.h);
  }

  y += brandHeaderH + 1.5;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.line(margin, y, pageWidth - margin, y);
  y += 2.5;

  // 2. Doctor Information & Hospital Information Box
  const docColW = contentWidth * 0.54;
  const hospColW = contentWidth - docColW;
  const boxPad = isA5 ? 2 : 2.6;
  const lineStep = isA5 ? 3.2 : 3.8;
  const metaFont = isA5 ? 7.2 : 8.3;

  const docLines: Array<{ text: string; bold?: boolean }> = [];
  if (model.doctor.name) docLines.push({ text: model.doctor.name, bold: true });
  if (model.doctor.designation) docLines.push({ text: model.doctor.designation.toUpperCase() });
  if (model.doctor.qualification) docLines.push({ text: model.doctor.qualification });
  if (model.doctor.registrationNumber) {
    docLines.push({ text: `Medical Registration No : ${model.doctor.registrationNumber}` });
  }
  if (docLines.length === 0) docLines.push({ text: '—' });

  const hospInfoLines: string[] = [];
  if (model.hospital.name) hospInfoLines.push(`Hospital : ${model.hospital.name.toUpperCase()}`);
  if (model.hospital.address) hospInfoLines.push(`Address : ${model.hospital.address}`);
  if (model.hospital.phone) hospInfoLines.push(`Phone : ${model.hospital.phone}`);
  if (model.hospital.email) hospInfoLines.push(`Email : ${model.hospital.email}`);
  if (model.hospital.gstin) hospInfoLines.push(`GSTIN : ${model.hospital.gstin}`);

  doc.setFontSize(metaFont);
  const docWrapped = docLines.flatMap((entry) =>
    doc.splitTextToSize(entry.text, docColW - boxPad * 2).map((t: string) => ({ text: t, bold: entry.bold })),
  );
  const hospWrapped = hospInfoLines.flatMap((line) =>
    doc.splitTextToSize(line, hospColW - boxPad * 2),
  );

  const infoHeaderH = isA5 ? 4.4 : 5;
  const infoContentH = Math.max(docWrapped.length, hospWrapped.length) * lineStep + boxPad * 2;
  const infoBoxH = infoHeaderH + infoContentH;

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.28);
  doc.rect(margin, y, contentWidth, infoBoxH);
  doc.line(margin + docColW, y, margin + docColW, y + infoBoxH);
  doc.line(margin, y + infoHeaderH, pageWidth - margin, y + infoHeaderH);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isA5 ? 6.6 : 7.4);
  doc.setTextColor(51, 65, 85);
  doc.text('DOCTOR INFORMATION', margin + boxPad, y + infoHeaderH - 1.3);
  doc.text('HOSPITAL INFORMATION', margin + docColW + boxPad, y + infoHeaderH - 1.3);

  doc.setFontSize(metaFont);
  doc.setTextColor(17, 24, 39);
  let dy = y + infoHeaderH + boxPad + 1.8;
  for (const item of docWrapped) {
    doc.setFont('helvetica', item.bold ? 'bold' : 'normal');
    doc.text(item.text, margin + boxPad, dy);
    dy += lineStep;
  }

  let hy = y + infoHeaderH + boxPad + 1.8;
  doc.setFont('helvetica', 'normal');
  for (const line of hospWrapped) {
    doc.text(line, margin + docColW + boxPad, hy);
    hy += lineStep;
  }

  y += infoBoxH + 2.5;

  // 3. Patient & Invoice Box with QR Code
  const qrSize = model.qrPayload ? (isA5 ? 10 : 12.5) : 0;
  const qrBlockW = qrSize ? qrSize + boxPad * 2 : 0;
  const patAreaW = contentWidth - qrBlockW;
  const patLeftW = patAreaW * 0.56;
  const patRightW = patAreaW - patLeftW;

  const patIdentity = [
    model.patientHeaderName || model.patientName,
    model.patientAge,
    model.patientGender,
  ]
    .filter(Boolean)
    .join('  ');

  const patLeftEntries = [
    `Patient : ${patIdentity}`,
    `UHID / Patient ID : ${model.patientId}${model.patientPhone ? `  |  Mobile : ${model.patientPhone}` : ''}`,
    model.patientEmail ? `Email : ${model.patientEmail}` : '',
    model.consultationDateTime ? `Consult Date / Time : ${model.consultationDateTime}` : '',
  ].filter(Boolean);

  const patRightEntries = [
    model.patientAddress ? `Address : ${model.patientAddress}` : '',
    `Invoice No : ${model.invoiceNumber}`,
    `Date / Time : ${model.invoiceDateTime || model.invoiceDate || '—'}`,
    model.dueDate ? `Due Date : ${model.dueDate}` : '',
    `Payment Status : ${model.paymentStatus}`,
  ].filter(Boolean);

  doc.setFontSize(metaFont);
  const patLeftWrapped = patLeftEntries.flatMap((line, idx) =>
    doc.splitTextToSize(line, patLeftW - boxPad * 2).map((t: string) => ({ text: t, bold: idx === 0 })),
  );
  const patRightWrapped = patRightEntries.flatMap((line) =>
    doc.splitTextToSize(line, patRightW - boxPad * 2).map((t: string) => ({
      text: t,
      isStatus: line.startsWith('Payment Status :'),
    })),
  );

  const patBoxH = Math.max(
    qrSize + boxPad * 2,
    Math.max(patLeftWrapped.length, patRightWrapped.length) * lineStep + boxPad * 2,
  );

  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.32);
  doc.rect(margin, y, contentWidth, patBoxH);

  if (model.qrPayload && qrSize > 0) {
    drawQrVector(doc, model.qrPayload, margin + boxPad, y + (patBoxH - qrSize) / 2, qrSize);
  }

  let pyL = y + boxPad + 2;
  const patLeftX = margin + qrBlockW + boxPad;
  for (const entry of patLeftWrapped) {
    doc.setFont('helvetica', entry.bold ? 'bold' : 'normal');
    doc.setTextColor(17, 24, 39);
    doc.text(entry.text, patLeftX, pyL);
    pyL += lineStep;
  }

  let pyR = y + boxPad + 2;
  const patRightX = margin + qrBlockW + patLeftW + boxPad;
  const isPaid = model.paymentStatus.trim().toLowerCase() === 'paid';
  for (const entry of patRightWrapped) {
    if (entry.isStatus) {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(isPaid ? 21 : 220, isPaid ? 128 : 38, isPaid ? 61 : 38);
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(17, 24, 39);
    }
    doc.text(entry.text, patRightX, pyR);
    pyR += lineStep;
  }

  y += patBoxH + 4;

  // 4. Billed Items Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isA5 ? 8.8 : 10);
  doc.setTextColor(15, 23, 42);
  doc.text('Billed Items', margin, y);
  y += 1.8;
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, pageWidth - margin, y);
  y += 2;

  const tableBody =
    model.items.length > 0
      ? model.items.map((item, idx) => [
          String(idx + 1),
          item.itemType && item.itemType.toLowerCase() !== 'service'
            ? `${item.description}\n(${item.itemType})`
            : item.description,
          String(item.quantity),
          inrForPdf(item.rate),
          `${item.taxPercent}%${item.taxAmount > 0 ? `\n(${inrForPdf(item.taxAmount)})` : ''}`,
          inrForPdf(item.lineTotal),
        ])
      : [['—', 'No billing items on this invoice.', '0', inrForPdf(0), '0%', inrForPdf(0)]];

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: margin + 10 },
    theme: 'grid',
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    styles: {
      font: 'helvetica',
      fontSize: isA5 ? 7.2 : 8.5,
      cellPadding: isA5 ? 1.4 : 2,
      textColor: [17, 24, 39],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      overflow: 'linebreak',
      valign: 'top',
    },
    headStyles: {
      fillColor: [248, 250, 252],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      lineColor: [30, 41, 59],
      lineWidth: 0.25,
    },
    head: [['Sr.', 'Description', 'Qty', 'Unit Price', 'GST / Tax', 'Total (Rs.)']],
    body: tableBody,
    columnStyles: {
      0: { cellWidth: contentWidth * 0.07, halign: 'center' },
      1: { cellWidth: contentWidth * 0.37 },
      2: { cellWidth: contentWidth * 0.08, halign: 'right' },
      3: { cellWidth: contentWidth * 0.16, halign: 'right' },
      4: { cellWidth: contentWidth * 0.15, halign: 'right' },
      5: { cellWidth: contentWidth * 0.17, halign: 'right', fontStyle: 'bold' },
    },
  });

  let cursor = (doc.lastAutoTable?.finalY ?? y + 14) + 5;

  // 5. Summary & Notes Section
  const summaryRows: Array<{ label: string; value: string; grand?: boolean; bold?: boolean }> = [
    { label: 'Subtotal:', value: inrForPdf(model.subtotal) },
    {
      label: `Discount${model.discountPercent > 0 ? ` (${model.discountPercent}%)` : ''}:`,
      value: `-${inrForPdf(model.discountAmount)}`,
    },
    {
      label: `GST${model.gstRate > 0 ? ` (${model.gstRate}%)` : ''}:`,
      value: inrForPdf(model.gstAmount),
    },
  ];
  if (model.otherTaxAmount > 0) {
    summaryRows.push({ label: 'Other Tax:', value: inrForPdf(model.otherTaxAmount) });
  }
  summaryRows.push({ label: 'Grand Total:', value: inrForPdf(model.payableAmount), grand: true });
  summaryRows.push({ label: 'Amount Paid:', value: inrForPdf(model.paidAmount) });
  summaryRows.push({ label: 'Balance Due:', value: inrForPdf(model.balanceAmount), bold: true });

  const totalsBoxW = contentWidth * 0.46;
  const notesBoxW = contentWidth - totalsBoxW - 6;
  const totalsRowH = 4.6 * s;
  const totalsBoxH = summaryRows.length * totalsRowH + 5;

  doc.setFontSize(metaFont);
  const notesWrapped = model.notes ? doc.splitTextToSize(model.notes, notesBoxW - 4) : [];
  const notesH = notesWrapped.length > 0 ? notesWrapped.length * lineStep + 10 : 0;
  const leftSummaryH = notesH + 10;
  const neededSummaryH = Math.max(totalsBoxH, leftSummaryH);

  if (cursor + neededSummaryH > pageHeight - margin - 14) {
    doc.addPage();
    cursor = margin;
  }

  // Left: Notes & Payment Mode/Status
  let leftY = cursor;
  if (notesWrapped.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(metaFont);
    doc.setTextColor(51, 65, 85);
    doc.text('Notes & Comments:', margin, leftY + 2.5);
    leftY += 4;
    const nBoxH = notesWrapped.length * lineStep + 3.5;
    doc.setDrawColor(203, 213, 225);
    doc.setFillColor(248, 250, 252);
    doc.rect(margin, leftY, notesBoxW, nBoxH, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    doc.text(notesWrapped, margin + 2, leftY + 3.4);
    leftY += nBoxH + 3.5;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(metaFont);
  doc.setTextColor(51, 65, 85);
  doc.text(`Payment Mode: ${model.paymentMode || '—'}`, margin, leftY + 2.5);
  doc.text(`Payment Status: ${model.paymentStatus}`, margin, leftY + 2.5 + lineStep);

  // Right: Totals Table Box
  const totalsX = pageWidth - margin - totalsBoxW;
  doc.setDrawColor(51, 65, 85);
  doc.setLineWidth(0.28);
  doc.rect(totalsX, cursor, totalsBoxW, totalsBoxH);

  let ty = cursor + 4.2;
  for (const row of summaryRows) {
    if (row.grand) {
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.35);
      doc.line(totalsX + 1.5, ty - 3.2, totalsX + totalsBoxW - 1.5, ty - 3.2);
      doc.line(totalsX + 1.5, ty + 1.3, totalsX + totalsBoxW - 1.5, ty + 1.3);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isA5 ? 8.6 : 10);
      doc.setTextColor(30, 58, 138);
    } else {
      doc.setFont('helvetica', row.bold ? 'bold' : 'normal');
      doc.setFontSize(isA5 ? 7.6 : 8.8);
      doc.setTextColor(15, 23, 42);
    }
    doc.text(row.label, totalsX + 2.5, ty);
    doc.text(row.value, totalsX + totalsBoxW - 2.5, ty, { align: 'right' });
    ty += totalsRowH;
  }

  cursor = Math.max(cursor + totalsBoxH, leftY + lineStep * 2) + 6;

  // 6. Footer (avoid creating a trailing blank page)
  const footerHeight = 11;
  if (cursor + footerHeight > pageHeight - margin) {
    doc.addPage();
    cursor = margin + 4;
  }

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.line(margin, cursor, pageWidth - margin, cursor);
  cursor += 4.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isA5 ? 7.6 : 8.8);
  doc.setTextColor(30, 41, 59);
  doc.text(
    `Thank you for choosing ${model.hospital.name || 'our hospital'}! Wish you good health!`,
    pageWidth / 2,
    cursor,
    { align: 'center' },
  );
  cursor += 3.8;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(isA5 ? 6.6 : 7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'This is a computer-generated invoice and does not require a physical signature.',
    pageWidth / 2,
    cursor,
    { align: 'center' },
  );
}

export async function createBillPdfBlob(model: BillPrintModel, paper: PaperSizeOption): Promise<Blob> {
  const { default: jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;

  const [logo, nabhLogo] = await Promise.all([
    model.hospital.logoUrl ? loadImageForPdf(model.hospital.logoUrl) : Promise.resolve(null),
    model.hospital.isNabhAccredited && model.hospital.accreditationLogoUrl
      ? loadImageForPdf(model.hospital.accreditationLogoUrl)
      : Promise.resolve(null),
  ]);

  if (paper.kind === 'thermal') {
    const width = paper.previewWidthMm;
    const scratch = new jsPDF({
      unit: 'mm',
      format: [width, 2000],
      orientation: 'portrait',
    });
    const finalY = renderThermalPdf(scratch, model, paper, logo);
    const exactHeight = Math.max(60, Math.ceil(finalY + paper.marginMm + 1.5));
    const doc = new jsPDF({
      unit: 'mm',
      format: [width, exactHeight],
      orientation: 'portrait',
    });
    renderThermalPdf(doc, model, paper, logo);
    return doc.output('blob');
  }

  const format: [number, number] =
    paper.id === 'a5'
      ? [148, 210]
      : paper.id === 'letter'
        ? [215.9, 279.4]
        : [210, 297];

  const doc = new jsPDF({
    unit: 'mm',
    format,
    orientation: 'portrait',
  });

  await renderStandardPdf(doc, autoTable, model, paper, logo, nabhLogo);
  return doc.output('blob');
}

export async function downloadBillPdf(options: {
  model: BillPrintModel;
  paper: PaperSizeOption;
  serverPdf?: Blob | null;
}): Promise<void> {
  const safeName = String(options.model.invoiceNumber || 'invoice').replace(/[^\w.-]+/g, '_');
  const blob = await createBillPdfBlob(options.model, options.paper);
  triggerDownload(blob, `Invoice_${safeName}.pdf`);
}
