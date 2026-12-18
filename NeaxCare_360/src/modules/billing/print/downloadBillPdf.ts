import type { BillPrintModel } from './billPrintModel';
import { formatInr } from './billPrintModel';
import type { PaperSizeOption } from './paperSizes';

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

export async function createBillPdfBlob(model: BillPrintModel, paper: PaperSizeOption): Promise<Blob> {
  const { default: jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;
  const thermal = paper.kind === 'thermal';
  const width = paper.id === '58mm' ? 58 : paper.id === '80mm' ? 80 : paper.id === 'a5' ? 148 : paper.id === 'letter' ? 216 : 210;
  const estimatedHeight = thermal ? Math.max(120, 70 + model.items.length * 18) : undefined;
  const doc = new jsPDF({
    unit: 'mm',
    format: thermal && estimatedHeight ? [width, estimatedHeight] : paper.id === 'a5' ? 'a5' : paper.id === 'letter' ? 'letter' : 'a4',
    orientation: 'portrait',
  });

  const margin = thermal ? 3 : 12;
  let y = margin;
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - margin * 2;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(thermal ? 11 : 16);
  doc.text(model.hospital.name || 'Hospital', pageWidth / 2, y, { align: 'center' });
  y += thermal ? 5 : 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(thermal ? 8 : 9);
  const headerLines = [model.hospital.address, [model.hospital.phone, model.hospital.email].filter(Boolean).join(' | '), model.hospital.gstin ? `GSTIN: ${model.hospital.gstin}` : '']
    .filter(Boolean);
  for (const line of headerLines) {
    const wrapped = doc.splitTextToSize(line, contentWidth);
    doc.text(wrapped, pageWidth / 2, y, { align: 'center' });
    y += wrapped.length * (thermal ? 3.4 : 4);
  }
  y += 1;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(thermal ? 9 : 11);
  doc.text('PATIENT BILL', pageWidth / 2, y, { align: 'center' });
  y += thermal ? 5 : 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(thermal ? 8 : 10);
  const meta = [
    `Invoice number: ${model.invoiceNumber}`,
    `Invoice date: ${model.invoiceDate || '—'}`,
    model.dueDate ? `Due date: ${model.dueDate}` : '',
    `Patient: ${model.patientName}`,
    `Patient ID: ${model.patientId}`,
    model.patientPhone ? `Mobile: ${model.patientPhone}` : '',
    model.appointmentDetails ? `Appointment: ${model.appointmentDetails}` : '',
  ].filter(Boolean);
  for (const line of meta) {
    const wrapped = doc.splitTextToSize(line, contentWidth);
    doc.text(wrapped, margin, y);
    y += wrapped.length * (thermal ? 3.6 : 4.5);
  }

  autoTable(doc, {
    startY: y + 2,
    margin: { left: margin, right: margin },
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: thermal ? 7 : 9, cellPadding: thermal ? 0.8 : 1.6, overflow: 'linebreak', valign: 'top' },
    headStyles: { fontStyle: 'bold', textColor: 30 },
    head: [thermal
      ? ['Description', 'Qty', 'Rate', 'Amount']
      : ['Description', 'Type', 'Qty', 'Rate', 'Tax %', 'Tax', 'Amount']],
    body: model.items.map((item) => thermal
      ? [
          `${item.description}\n${item.itemType} · Tax ${item.taxPercent}% (${inrForPdf(item.taxAmount)})`,
          String(item.quantity),
          inrForPdf(item.rate),
          inrForPdf(item.lineTotal),
        ]
      : [
          item.description,
          item.itemType,
          String(item.quantity),
          inrForPdf(item.rate),
          String(item.taxPercent),
          inrForPdf(item.taxAmount),
          inrForPdf(item.lineTotal),
        ]),
    columnStyles: thermal
      ? { 0: { cellWidth: contentWidth * 0.46 }, 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } }
      : { 0: { cellWidth: contentWidth * 0.28 }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' } },
  });

  const finalY = (doc as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 10;
  let cursor = finalY + 6;
  const pageHeight = doc.internal.pageSize.getHeight();
  if (!thermal && cursor > pageHeight - 40) {
    doc.addPage();
    cursor = margin;
  }
  const summary = [
    `Subtotal: ${inrForPdf(model.subtotal)}`,
    `Discount: ${inrForPdf(model.discountAmount)}`,
    `Tax / GST: ${inrForPdf(model.taxAmount)}`,
    `Total payable: ${inrForPdf(model.payableAmount)}`,
    `Payment mode: ${model.paymentMode || '—'}`,
    `Payment status: ${model.paymentStatus || 'Pending'}`,
    model.notes ? `Notes: ${model.notes}` : '',
  ].filter(Boolean);
  doc.setFontSize(thermal ? 8 : 10);
  for (const line of summary) {
    const wrapped = doc.splitTextToSize(line, contentWidth);
    if (!thermal && cursor + wrapped.length * 5 > pageHeight - margin) {
      doc.addPage();
      cursor = margin;
    }
    doc.text(wrapped, margin, cursor);
    cursor += wrapped.length * (thermal ? 3.8 : 5);
  }
  cursor += 4;
  doc.setFont('helvetica', 'bold');
  doc.text('Thank you', pageWidth / 2, cursor, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.text('Get well soon', pageWidth / 2, cursor + 4, { align: 'center' });

  return doc.output('blob');
}

export async function downloadBillPdf(options: {
  model: BillPrintModel;
  paper: PaperSizeOption;
  serverPdf?: Blob | null;
}): Promise<void> {
  const safeName = String(options.model.invoiceNumber || 'invoice').replace(/[^\w.-]+/g, '_');
  if (await blobLooksLikePdf(options.serverPdf)) {
    triggerDownload(options.serverPdf as Blob, `Invoice_${safeName}.pdf`);
    return;
  }
  const blob = await createBillPdfBlob(options.model, options.paper);
  triggerDownload(blob, `Invoice_${safeName}.pdf`);
}
