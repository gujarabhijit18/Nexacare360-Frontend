import type { PaperSizeOption } from './paperSizes';
import { buildBillPrintCss } from './printCss';

function waitForImages(doc: Document, timeoutMs = 1500): Promise<void> {
  const images = Array.from(doc.querySelectorAll('img')).filter((img) => !img.complete);
  if (images.length === 0) return Promise.resolve();
  return new Promise((resolve) => {
    let remaining = images.length;
    const done = () => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearTimeout(timer);
        resolve();
      }
    };
    const timer = window.setTimeout(resolve, timeoutMs);
    for (const img of images) {
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    }
  });
}

/**
 * Opens the operating-system print dialog through window.print().
 * The dialog lists printers the OS already installed (USB, Wi-Fi, Ethernet, Bluetooth).
 * When "Printer Default" is selected, @page uses `size: auto` so the OS/printer driver
 * chooses the configured paper dimensions without forcing hardware settings from JS.
 */
export function printBillDocument(source: HTMLElement, paper: PaperSizeOption): void {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.setAttribute('title', 'Patient bill print');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  document.body.appendChild(iframe);

  const frameWindow = iframe.contentWindow;
  const frameDocument = iframe.contentDocument;
  if (!frameWindow || !frameDocument) {
    iframe.remove();
    throw new Error('The print preview could not be opened in this browser.');
  }

  const markup = source.outerHTML;
  frameDocument.open();
  frameDocument.write(`<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Tax Invoice</title>
    <style>${buildBillPrintCss(paper)}</style>
  </head>
  <body>${markup}</body>
</html>`);
  frameDocument.close();

  const removeFrame = () => {
    window.setTimeout(() => iframe.remove(), 500);
  };
  frameWindow.addEventListener('afterprint', removeFrame, { once: true });

  void waitForImages(frameDocument).then(() => {
    window.setTimeout(() => {
      frameWindow.focus();
      frameWindow.print();
      window.setTimeout(removeFrame, 60_000);
    }, 100);
  });
}
