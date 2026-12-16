import QRCode from 'qrcode';

export interface QrMatrix {
  size: number;
  cells: Array<[number, number]>;
}

/** Builds a synchronous QR code module list for both SVG preview and jsPDF vector rendering. */
export function buildQrMatrix(payload: string): QrMatrix | null {
  const text = payload.trim();
  if (!text) return null;
  try {
    const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
    const size = qr.modules.size;
    const cells: Array<[number, number]> = [];
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if (qr.modules.get(y, x)) {
          cells.push([x, y]);
        }
      }
    }
    return { size, cells };
  } catch {
    return null;
  }
}
