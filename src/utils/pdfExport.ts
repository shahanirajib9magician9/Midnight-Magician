// Shared lazy PDF/canvas capture helper using html2canvas + jspdf (avoids monolithic html2pdf bundle)

export async function captureElementCanvas(
  el: HTMLElement,
  options: {
    scale?: number;
    backgroundColor?: string;
    windowWidth?: number;
    width?: number;
    height?: number;
  } = {}
): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && (document as any).fonts?.ready) {
    try {
      await (document as any).fonts.ready;
    } catch {
      // ignore font readiness failure
    }
  }

  // @ts-ignore - html2canvas is resolved from node_modules
  const { default: html2canvas } = await import('html2canvas');

  return await html2canvas(el, {
    scale: options.scale ?? 2,
    useCORS: true,
    allowTaint: false,
    backgroundColor: options.backgroundColor ?? '#ffffff',
    logging: false,
    scrollX: 0,
    scrollY: 0,
    width: options.width ?? el.offsetWidth,
    height: options.height ?? el.offsetHeight,
    windowWidth: options.windowWidth ?? el.scrollWidth + 40,
    onclone: (clonedDoc: Document) => {
      const styleEl = clonedDoc.createElement('style');
      styleEl.textContent = `
        img[width="1"][height="1"] {
          display: inline !important;
          vertical-align: baseline !important;
        }
      `;
      clonedDoc.head.appendChild(styleEl);
    },
  });
}

export async function saveElementAsA4Pdf(
  el: HTMLElement,
  options: {
    filename: string;
    marginMm?: number;
    scale?: number;
  }
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const margin = options.marginMm ?? 10;
  const pageW = 210;
  const pageH = 297;
  const usableW = pageW - margin * 2;
  const usableH = pageH - margin * 2;

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const sheetNodes = Array.from(
    el.querySelectorAll<HTMLElement>('[id^="khosra-a4-sheet-"]')
  );

  if (sheetNodes.length > 0) {
    for (let i = 0; i < sheetNodes.length; i++) {
      if (i > 0) pdf.addPage();
      const canvas = await captureElementCanvas(sheetNodes[i], {
        scale: options.scale ?? 2,
      });
      const ratio = canvas.width / canvas.height;
      let drawW = usableW;
      let drawH = drawW / ratio;
      if (drawH > usableH) {
        drawH = usableH;
        drawW = drawH * ratio;
      }
      const x = (pageW - drawW) / 2;
      const y = (pageH - drawH) / 2;
      pdf.addImage(
        canvas.toDataURL('image/jpeg', 0.98),
        'JPEG',
        x,
        y,
        drawW,
        drawH,
        undefined,
        'FAST'
      );
    }
    pdf.save(options.filename);
    return;
  }

  // Generic single/multi-page container slicing for A4 portrait
  const canvas = await captureElementCanvas(el, {
    scale: options.scale ?? 2,
  });
  const pxPerMm = canvas.width / usableW;
  const pageSlicePx = Math.floor(usableH * pxPerMm);

  let yOffset = 0;
  let pageIndex = 0;

  while (yOffset < canvas.height) {
    if (pageIndex > 0) pdf.addPage();
    const sliceH = Math.min(pageSlicePx, canvas.height - yOffset);
    const sliceCanvas = document.createElement('canvas');
    sliceCanvas.width = canvas.width;
    sliceCanvas.height = sliceH;
    const ctx = sliceCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
      ctx.drawImage(canvas, 0, yOffset, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
    }
    const drawH = sliceH / pxPerMm;
    pdf.addImage(
      sliceCanvas.toDataURL('image/jpeg', 0.98),
      'JPEG',
      margin,
      margin,
      usableW,
      drawH,
      undefined,
      'FAST'
    );
    yOffset += sliceH;
    pageIndex++;
  }

  pdf.save(options.filename);
}
