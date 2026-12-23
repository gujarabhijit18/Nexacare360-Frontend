import type { PaperSizeOption } from './paperSizes';
import { buildBillPrintCss } from './printCss';

/**
 * Opens the operating-system print dialog through window.print().
 * The dialog lists printers the OS already installed (USB, Wi-Fi, Ethernet, Bluetooth).
 * This does not detect printers or send ESC/POS commands. A silent or raw-receipt
 * bridge can be added later beside this function without coupling the app to one SDK.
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
    <title>Patient Bill</title>
    <style>${buildBillPrintCss(paper)}</style>
  </head>
  <body>${markup}</body>
</html>`);
  frameDocument.close();

  const removeFrame = () => {
    window.setTimeout(() => iframe.remove(), 500);
  };
  frameWindow.addEventListener('afterprint', removeFrame, { once: true });

  window.setTimeout(() => {
    frameWindow.focus();
    frameWindow.print();
    window.setTimeout(removeFrame, 60_000);
  }, 200);
}
