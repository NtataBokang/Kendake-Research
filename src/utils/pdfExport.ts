import { jsPDF } from 'jspdf';
import type { QuantSummary } from './quantStats';
import type { AnalysisReport, Study } from '../types/research';
import type { ExecutiveReportPayload } from '../components/admin/PdfReportModal';

async function svgElementToPngDataUrl(
  svgEl: SVGSVGElement
): Promise<{ dataUrl: string; width: number; height: number } | null> {
  try {
    const rect = svgEl.getBoundingClientRect();
    const width = Math.max(300, Math.round(rect.width || 560));
    const height = Math.max(160, Math.round(rect.height || 220));

    const cloned = svgEl.cloneNode(true) as SVGSVGElement;
    cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    cloned.setAttribute('width', String(width));
    cloned.setAttribute('height', String(height));
    const svgStyle = document.createElementNS('http://www.w3.org/2000/svg', 'style');
    svgStyle.textContent = '* { font-family: "Albert Sans", ui-sans-serif, system-ui, sans-serif !important; }';
    cloned.insertBefore(svgStyle, cloned.firstChild);

    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(cloned);
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    return await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const scale = 2;
          const canvas = document.createElement('canvas');
          canvas.width = width * scale;
          canvas.height = height * scale;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(url);
            resolve(null);
            return;
          }
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.scale(scale, scale);
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/png');
          URL.revokeObjectURL(url);
          resolve({ dataUrl, width, height });
        } catch {
          URL.revokeObjectURL(url);
          resolve(null);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  } catch {
    return null;
  }
}

async function loadImageAsPngDataUrl(
  src: string
): Promise<{ dataUrl: string; width: number; height: number } | null> {
  let objectUrl: string | null = null;
  try {
    let resolvedSrc = src;
    try {
      const response = await fetch(src);
      if (response.ok) {
        const blob = await response.blob();
        objectUrl = URL.createObjectURL(blob);
        resolvedSrc = objectUrl;
      }
    } catch {
      // Fall back to direct image URL
    }

    return await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const width = img.naturalWidth || img.width || 400;
          const height = img.naturalHeight || img.height || 100;
          const scale = 2;
          const canvas = document.createElement('canvas');
          canvas.width = width * scale;
          canvas.height = height * scale;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            if (objectUrl) URL.revokeObjectURL(objectUrl);
            resolve(null);
            return;
          }
          ctx.scale(scale, scale);
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/png');
          if (objectUrl) URL.revokeObjectURL(objectUrl);
          resolve({ dataUrl, width, height });
        } catch {
          if (objectUrl) URL.revokeObjectURL(objectUrl);
          resolve(null);
        }
      };
      img.onerror = () => {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        resolve(null);
      };
      img.src = resolvedSrc;
    });
  } catch {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    return null;
  }
}

let cachedAlbertSansFonts: { regular: string; bold: string } | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function ensureAlbertSansFont(doc: jsPDF): Promise<'AlbertSans' | 'helvetica'> {
  try {
    if (!cachedAlbertSansFonts) {
      const [regularRes, boldRes] = await Promise.all([
        fetch('/fonts/AlbertSans-Regular.ttf'),
        fetch('/fonts/AlbertSans-Bold.ttf'),
      ]);
      if (!regularRes.ok || !boldRes.ok) {
        return 'helvetica';
      }
      const [regularBuf, boldBuf] = await Promise.all([
        regularRes.arrayBuffer(),
        boldRes.arrayBuffer(),
      ]);
      cachedAlbertSansFonts = {
        regular: arrayBufferToBase64(regularBuf),
        bold: arrayBufferToBase64(boldBuf),
      };
    }

    doc.addFileToVFS('AlbertSans-Regular.ttf', cachedAlbertSansFonts.regular);
    doc.addFont('AlbertSans-Regular.ttf', 'AlbertSans', 'normal');
    doc.addFileToVFS('AlbertSans-Bold.ttf', cachedAlbertSansFonts.bold);
    doc.addFont('AlbertSans-Bold.ttf', 'AlbertSans', 'bold');
    return 'AlbertSans';
  } catch {
    return 'helvetica';
  }
}

export async function exportExecutivePdf(params: {
  study: Study;
  quant: QuantSummary;
  latestReport: AnalysisReport | null;
  executiveReport: ExecutiveReportPayload;
  reportElementId?: string;
  logoSrc?: string;
}): Promise<string> {
  const {
    study,
    quant,
    latestReport,
    executiveReport,
    reportElementId = 'printable-pdf-report',
    logoSrc = '/assets/aistudio/KENDAKE_1_277c2ee7.png',
  } = params;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const fontFamily = await ensureAlbertSansFont(doc);
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = 16;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 20) {
      doc.addPage();
      y = 18;
    }
  };

  const writeWrapped = (
    text: string,
    options: {
      fontSize?: number;
      bold?: boolean;
      color?: [number, number, number];
      lineHeight?: number;
      indent?: number;
    } = {}
  ) => {
    const fontSize = options.fontSize ?? 10;
    const lineHeight = options.lineHeight ?? fontSize * 0.45;
    const indent = options.indent ?? 0;
    doc.setFont(fontFamily, options.bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    const [r, g, b] = options.color ?? [30, 41, 59];
    doc.setTextColor(r, g, b);
    const lines = doc.splitTextToSize(text, contentWidth - indent) as string[];
    lines.forEach((line) => {
      ensureSpace(lineHeight + 2);
      doc.text(line, margin + indent, y);
      y += lineHeight;
    });
  };

  // Header with attached KENDAKE logo distinctly separated at the top (~100px gap)
  const logoImage = logoSrc ? await loadImageAsPngDataUrl(logoSrc) : null;
  if (logoImage) {
    const maxLogoHeight = 13;
    const rawRatio = logoImage.width / Math.max(1, logoImage.height);
    const logoWidth = Math.min(76, rawRatio * maxLogoHeight);
    const logoHeight = logoWidth / Math.max(0.1, rawRatio);
    doc.addImage(logoImage.dataUrl, 'PNG', margin, y, logoWidth, logoHeight);
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(9);
    doc.setTextColor(29, 78, 216);
    doc.text('EXECUTIVE REPORT', pageWidth - margin, y + logoHeight / 2 + 1, { align: 'right' });
    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y + logoHeight + 4, pageWidth - margin, y + logoHeight + 4);
    y += logoHeight + 32;
  } else {
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(9);
    doc.setTextColor(29, 78, 216);
    doc.text('K E N D A K E · EXECUTIVE REPORT', margin, y);
    y += 32;
  }

  writeWrapped(study.title, { fontSize: 18, bold: true, color: [15, 23, 42], lineHeight: 7.5 });
  y += 1;

  writeWrapped(
    `Client: ${study.clientName}   |   Privacy: ${study.privacyConfig.regime}   |   Sample: n = ${quant.screenedInCount}   |   Date: ${new Date().toLocaleDateString()}`,
    { fontSize: 9, color: [100, 116, 139], lineHeight: 4.5 }
  );

  y += 2;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 7;

  // Executive Summary
  writeWrapped(executiveReport.executiveHeadline, {
    fontSize: 13,
    bold: true,
    color: [15, 23, 42],
    lineHeight: 5.5,
  });
  y += 1.5;
  writeWrapped(executiveReport.executiveSummary, {
    fontSize: 10,
    color: [51, 65, 85],
    lineHeight: 4.8,
  });
  y += 5;

  // KPI Boxes
  ensureSpace(22);
  const kpiWidth = (contentWidth - 9) / 4;
  const kpis = [
    { label: 'Qualified Replies (n)', value: String(quant.screenedInCount) },
    { label: 'Reply Goal', value: String(study.samplingPlan.quantTargetN) },
    { label: 'Privacy Rules', value: study.privacyConfig.regime },
    { label: 'Themes Found', value: String(latestReport?.themes.length ?? 0) },
  ];
  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (kpiWidth + 3);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, y, kpiWidth, 16, 2, 2, 'FD');
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + 3, y + 5.5);
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(kpi.value, x + 3, y + 12.5);
  });
  y += 22;

  // Embedded Charts (from rendered Recharts SVGs)
  const container = document.getElementById(reportElementId);
  if (container) {
    const svgs = Array.from(container.querySelectorAll('svg.recharts-surface')) as SVGSVGElement[];
    if (svgs.length > 0) {
      ensureSpace(60);
      writeWrapped('Response & Demographic Charts', {
        fontSize: 11,
        bold: true,
        color: [15, 23, 42],
        lineHeight: 5,
      });
      y += 2;

      const chartImages = await Promise.all(svgs.slice(0, 3).map(svgElementToPngDataUrl));
      const validImages = chartImages.filter(
        (item): item is { dataUrl: string; width: number; height: number } => item !== null
      );

      if (validImages.length > 0) {
        const cols = validImages.length === 1 ? 1 : 2;
        const cellWidth = cols === 1 ? contentWidth : (contentWidth - 6) / 2;
        for (let i = 0; i < validImages.length; i += cols) {
          const row = validImages.slice(i, i + cols);
          const maxH = Math.max(
            ...row.map((img) => Math.min(54, (img.height / img.width) * cellWidth))
          );
          ensureSpace(maxH + 6);
          row.forEach((img, colIdx) => {
            const imgH = Math.min(54, (img.height / img.width) * cellWidth);
            const x = margin + colIdx * (cellWidth + 6);
            doc.setDrawColor(226, 232, 240);
            doc.rect(x, y, cellWidth, imgH);
            doc.addImage(img.dataUrl, 'PNG', x, y, cellWidth, imgH);
          });
          y += maxH + 6;
        }
      }
    }
  }

  // Quantitative Summary Table
  if (quant.questionStats.length > 0) {
    ensureSpace(26);
    writeWrapped('Survey Numbers Summary', {
      fontSize: 11,
      bold: true,
      color: [15, 23, 42],
      lineHeight: 5,
    });
    y += 2;

    const colWidths = [contentWidth - 54, 12, 14, 14, 14];
    const headers = ['Survey Question', 'n', 'Average', 'Middle', 'Spread'];

    const drawTableHeader = () => {
      doc.setFillColor(241, 245, 249);
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, contentWidth, 7, 'FD');
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      let cx = margin + 2;
      headers.forEach((h, i) => {
        if (i === 0) {
          doc.text(h, cx, y + 4.8);
        } else {
          doc.text(h, cx + colWidths[i] - 3, y + 4.8, { align: 'right' });
        }
        cx += colWidths[i];
      });
      y += 7;
    };

    drawTableHeader();

    quant.questionStats.forEach((qs, idx) => {
      const promptLines = doc.splitTextToSize(qs.prompt, colWidths[0] - 4) as string[];
      const rowH = Math.max(7, promptLines.length * 3.8 + 3);
      if (y + rowH > pageHeight - 20) {
        doc.addPage();
        y = 18;
        drawTableHeader();
      }
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, rowH, 'F');
      }
      doc.setDrawColor(241, 245, 249);
      doc.line(margin, y + rowH, pageWidth - margin, y + rowH);

      doc.setFont(fontFamily, 'normal');
      doc.setFontSize(8);
      doc.setTextColor(30, 41, 59);
      promptLines.forEach((line, li) => {
        doc.text(line, margin + 2, y + 4.5 + li * 3.8);
      });

      const vals = [
        String(qs.answeredCount),
        qs.mean !== undefined ? qs.mean.toFixed(2) : '—',
        qs.median !== undefined ? String(qs.median) : '—',
        qs.stdDev !== undefined ? qs.stdDev.toFixed(2) : '—',
      ];
      let cx = margin + colWidths[0];
      vals.forEach((v, vi) => {
        doc.text(v, cx + colWidths[vi + 1] - 3, y + 4.5, { align: 'right' });
        cx += colWidths[vi + 1];
      });
      y += rowH;
    });
    y += 6;
  }

  // Findings
  if (executiveReport.keyFindings.length > 0) {
    ensureSpace(18);
    writeWrapped('Key Findings', {
      fontSize: 11,
      bold: true,
      color: [15, 23, 42],
      lineHeight: 5,
    });
    y += 1.5;
    executiveReport.keyFindings.forEach((f) => {
      writeWrapped(`•  ${f}`, { fontSize: 9.5, color: [51, 65, 85], lineHeight: 4.5, indent: 2 });
      y += 1;
    });
    y += 4;
  }

  // Strategic Recommendations
  if (executiveReport.strategicRecommendations.length > 0) {
    ensureSpace(18);
    writeWrapped('Recommended Next Steps', {
      fontSize: 11,
      bold: true,
      color: [15, 23, 42],
      lineHeight: 5,
    });
    y += 1.5;
    executiveReport.strategicRecommendations.forEach((r) => {
      writeWrapped(`•  ${r}`, { fontSize: 9.5, color: [51, 65, 85], lineHeight: 4.5, indent: 2 });
      y += 1;
    });
    y += 4;
  }

  // Qualitative Themes
  if (latestReport && latestReport.themes.length > 0) {
    ensureSpace(20);
    writeWrapped('Main Themes & Different Opinions', {
      fontSize: 11,
      bold: true,
      color: [15, 23, 42],
      lineHeight: 5,
    });
    y += 2;
    latestReport.themes.forEach((t) => {
      ensureSpace(16);
      writeWrapped(t.theme, { fontSize: 9.5, bold: true, color: [15, 23, 42], lineHeight: 4.5 });
      writeWrapped(t.summary, { fontSize: 9, color: [51, 65, 85], lineHeight: 4.2 });
      if (t.negativeCases) {
        writeWrapped(`Different opinions: ${t.negativeCases}`, {
          fontSize: 8.5,
          color: [100, 116, 139],
          lineHeight: 4,
        });
      }
      y += 2.5;
    });
    y += 3;
  }

  // Methodology & Limitations
  ensureSpace(18);
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 5;
  writeWrapped(`How This Study Was Run & Privacy: ${executiveReport.methodologyAndComplianceNote}`, {
    fontSize: 8.5,
    color: [71, 85, 105],
    lineHeight: 4,
  });
  y += 1.5;
  writeWrapped(`Important Things to Keep in Mind: ${executiveReport.limitationsNote}`, {
    fontSize: 8.5,
    color: [71, 85, 105],
    lineHeight: 4,
  });

  // Copyright & attribution footer across every PDF page
  const totalPages = doc.getNumberOfPages();
  const copyrightText = '© 2026 Kendake Research System. Made in South Africa.';
  for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
    doc.setPage(pageNum);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14);
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(copyrightText, margin, pageHeight - 9.5);
    doc.text(`Page ${pageNum} of ${totalPages}`, pageWidth - margin, pageHeight - 9.5, {
      align: 'right',
    });
  }

  const fileName = `${study.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'research'}-executive-report.pdf`;
  const pdfBlob = doc.output('blob');
  const blobUrl = URL.createObjectURL(pdfBlob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);

  return fileName;
}
