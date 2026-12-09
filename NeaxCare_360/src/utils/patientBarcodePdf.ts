import type { Patient } from '@/api/api';
import {
  DEFAULT_HOSPITAL_NAME,
  encodePatientBarcodeValue,
  formatPatientRegistrationDate,
  generateCode128DataUrl,
  generateQrCodeDataUrl,
  getPatientDisplayName,
  getPatientSafeIdentifier,
} from '@/utils/patientBarcode';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Unable to load image for PDF.'));
    image.src = src;
  });
}

export async function downloadPatientBarcodeCardPdf(
  patient: Patient,
  hospitalName = DEFAULT_HOSPITAL_NAME,
): Promise<void> {
  const encoded = encodePatientBarcodeValue(patient);
  if (!encoded) {
    throw new Error('A Patient ID is required to generate the barcode card.');
  }

  const [{ default: jsPDF }, barcodeSrc, qrSrc] = await Promise.all([
    import('jspdf'),
    Promise.resolve(generateCode128DataUrl(encoded)),
    generateQrCodeDataUrl(encoded),
  ]);

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [90, 54] });
  const name = getPatientDisplayName(patient);
  const identifier = getPatientSafeIdentifier(patient);

  doc.setFillColor(8, 145, 178);
  doc.rect(0, 0, 90, 12, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('PATIENT IDENTIFICATION', 4, 5);
  doc.setFontSize(10);
  doc.text(hospitalName.slice(0, 42), 4, 10);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.text('Patient name', 4, 18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  const splitName = doc.splitTextToSize(name, 54);
  doc.text(splitName, 4, 23);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('Patient ID / UHID', 4, 34);
  doc.setTextColor(14, 116, 144);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(String(identifier), 4, 38.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('Registration date', 4, 44);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(formatPatientRegistrationDate(patient.created_at), 4, 48);

  try {
    const qrImage = await loadImage(qrSrc);
    doc.addImage(qrImage, 'PNG', 66, 14, 20, 20);
  } catch {
    /* QR is optional for download if canvas encoding fails */
  }

  try {
    const barcodeImage = await loadImage(barcodeSrc);
    doc.addImage(barcodeImage, 'PNG', 32, 42, 54, 10);
  } catch {
    /* barcode image optional fallback already has ID text */
  }

  const safeName = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'patient';
  doc.save(`${safeName}_barcode_card.pdf`);
}

export function printPatientBarcodeCard(patient: Patient, hospitalName = DEFAULT_HOSPITAL_NAME): void {
  const encoded = encodePatientBarcodeValue(patient);
  if (!encoded) {
    throw new Error('A Patient ID is required to print the barcode card.');
  }
  const barcodeSrc = generateCode128DataUrl(encoded);
  const identifier = getPatientSafeIdentifier(patient);
  const name = getPatientDisplayName(patient);
  const registered = formatPatientRegistrationDate(patient.created_at);

  const printWindow = window.open('', '_blank', 'noopener,noreferrer,width=720,height=520');
  if (!printWindow) {
    throw new Error('Pop-up blocked. Allow pop-ups to print the barcode card.');
  }

  void generateQrCodeDataUrl(encoded).then((qrSrc: string) => {
    printWindow.document.open();
    printWindow.document.write(`<!DOCTYPE html>
<html>
  <head>
    <title>Patient Barcode Card - ${identifier}</title>
    <style>
      @page { size: 90mm 54mm; margin: 0; }
      body { margin: 0; font-family: Arial, Helvetica, sans-serif; background: #fff; }
      .card { width: 90mm; height: 54mm; box-sizing: border-box; border: 1px solid #e2e8f0; }
      .header { background: #0e7490; color: #fff; padding: 6px 10px; }
      .kicker { font-size: 8px; letter-spacing: 0.12em; text-transform: uppercase; margin: 0; }
      h1 { font-size: 13px; margin: 2px 0 0; }
      .body { display: flex; gap: 10px; padding: 8px 10px 4px; }
      .meta p { margin: 0 0 2px; font-size: 9px; color: #64748b; }
      .meta strong { display: block; color: #0f172a; font-size: 13px; }
      .id { font-family: ui-monospace, monospace; color: #0e7490 !important; font-size: 12px !important; }
      img.qr { width: 22mm; height: 22mm; }
      .barcode { text-align: center; }
      .barcode img { height: 12mm; }
      .hint { text-align: center; font-size: 8px; color: #94a3b8; margin: 2px 0 0; }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="header">
        <p class="kicker">Patient identification</p>
        <h1>${escapeHtml(hospitalName)}</h1>
      </div>
      <div class="body">
        <div class="meta">
          <p>Patient name</p>
          <strong>${escapeHtml(name)}</strong>
          <p style="margin-top:8px">Patient ID / UHID</p>
          <strong class="id">${escapeHtml(identifier)}</strong>
          <p style="margin-top:8px">Registration date</p>
          <strong>${escapeHtml(registered)}</strong>
        </div>
        <img class="qr" src="${qrSrc}" alt="Patient QR code" />
      </div>
      <div class="barcode">
        <img src="${barcodeSrc}" alt="Patient barcode" />
        <p class="hint">Contains Patient ID only</p>
      </div>
    </div>
    <script>
      window.onload = function () {
        window.focus();
        window.print();
      };
    </script>
  </body>
</html>`);
    printWindow.document.close();
  });
}

function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
