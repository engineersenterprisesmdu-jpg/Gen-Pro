/**
 * Utility to trigger print reliably across browser environments and iframe previews.
 */
export function triggerPrint(elementId?: string, documentTitle?: string) {
  // Focus the current window
  window.focus();

  const originalTitle = document.title;
  if (documentTitle) {
    document.title = documentTitle;
  }

  try {
    window.print();
  } catch (err) {
    console.warn('Direct window.print() failed, attempting iframe print fallback:', err);
    if (elementId) {
      const el = document.getElementById(elementId);
      if (el) {
        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        document.body.appendChild(iframe);

        const doc = iframe.contentWindow?.document;
        if (doc) {
          doc.open();
          doc.write(`
            <!DOCTYPE html>
            <html>
              <head>
                <title>${documentTitle || 'Service History Report'}</title>
                <style>
                  body { font-family: system-ui, -apple-system, sans-serif; padding: 20px; color: #000; background: #fff; }
                  table { width: 100%; border-collapse: collapse; margin-top: 10px; }
                  th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; font-size: 12px; }
                  th { background: #f1f5f9; font-weight: bold; }
                  .print\\:hidden, .print-hidden { display: none !important; }
                  * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                </style>
              </head>
              <body>
                ${el.innerHTML}
              </body>
            </html>
          `);
          doc.close();

          setTimeout(() => {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
            setTimeout(() => {
              document.body.removeChild(iframe);
            }, 1000);
          }, 250);
        }
      }
    }
  } finally {
    if (documentTitle) {
      setTimeout(() => {
        document.title = originalTitle;
      }, 1500);
    }
  }
}
