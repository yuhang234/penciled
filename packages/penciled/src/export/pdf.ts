import { groupByDay } from './filter.ts';
import type { Annotation, ExportOptions } from './types.ts';
import { formatTime, recordOf, resolveOptions } from './util.ts';

// A minimal, dependency-free PDF writer. It renders text with STSong-Light, a standard Adobe CJK
// font that PDF viewers ship support for, so Chinese and other CJK text displays without the font
// being embedded. Text is encoded as UTF-16BE hex strings for the UniGB-UCS2-H CMap. Latin text
// renders with the same font. The output is a valid single- or multi-page PDF 1.4 document.

const PAGE_W = 595; // A4 width in points
const PAGE_H = 842; // A4 height in points
const MARGIN = 50;
const FONT_SIZE = 11;
const LINE_HEIGHT = 16;
const LINES_PER_PAGE = Math.floor((PAGE_H - MARGIN * 2) / LINE_HEIGHT);

/** Encodes a string as a UTF-16BE hex string for a PDF text-showing operator. */
function hexText(text: string): string {
  let hex = '';
  for (let i = 0; i < text.length; i++) {
    hex += text.charCodeAt(i).toString(16).padStart(4, '0');
  }
  return `<${hex}>`;
}

/** Builds the text-showing operators for one page from its lines. */
function pageContent(lines: string[]): string {
  const parts: string[] = [
    'BT',
    `/F1 ${FONT_SIZE} Tf`,
    `${LINE_HEIGHT} TL`,
    `${MARGIN} ${PAGE_H - MARGIN} Td`,
  ];
  for (const line of lines) {
    parts.push(`${hexText(line)} Tj`, 'T*');
  }
  parts.push('ET');
  return parts.join('\n');
}

/** Renders annotations as a PDF document, one section per day, flowing across pages. */
export function toPdf(annotations: Annotation[], options: ExportOptions): Uint8Array {
  const opts = resolveOptions(options);
  const groups = groupByDay(annotations);

  // Flatten into display lines: a day heading, then each annotation's quote, note and time.
  const allLines: string[] = [opts.title, ''];
  if (opts.author) allLines.push(opts.author, '');
  if (groups.size === 0) {
    allLines.push('(No annotations)');
  }
  for (const [day, list] of groups) {
    allLines.push(day, '');
    for (const a of list) {
      const r = recordOf(a, opts);
      allLines.push(r.quote, '');
      if (r.note) allLines.push(`Note: ${r.note}`, '');
      if (opts.includeTime) {
        allLines.push(`Created: ${formatTime(r.createdAt)}`);
        if (r.updatedAt && r.updatedAt !== r.createdAt)
          allLines.push(`Updated: ${formatTime(r.updatedAt)}`);
        allLines.push('');
      } else if (!r.note) {
        allLines.push('');
      }
    }
  }

  // Split into pages.
  const pages: string[][] = [];
  for (let i = 0; i < allLines.length; i += LINES_PER_PAGE) {
    pages.push(allLines.slice(i, i + LINES_PER_PAGE));
  }
  if (pages.length === 0) pages.push(['']);

  return buildPdf(pages);
}

/** Assembles the PDF bytes from page content streams. */
function buildPdf(pages: string[][]): Uint8Array {
  const objects: string[] = [];
  // Object 1: catalog. Object 2: pages. Objects 3..: page, content, font, cidfont, descriptor.
  const pageCount = pages.length;
  // Each page needs a page object and a content object: 2 objects per page, starting at object 3.
  const firstPageObj = 3;
  const fontObj = firstPageObj + pageCount * 2;
  const cidFontObj = fontObj + 1;
  const descriptorObj = cidFontObj + 1;

  // 1: Catalog
  objects[1] = `<< /Type /Catalog /Pages 2 0 R >>`;
  // 2: Pages
  const kids = Array.from({ length: pageCount }, (_, i) => `${firstPageObj + i * 2} 0 R`).join(' ');
  objects[2] = `<< /Type /Pages /Kids [${kids}] /Count ${pageCount} >>`;

  for (let i = 0; i < pageCount; i++) {
    const pageObj = firstPageObj + i * 2;
    const contentObj = pageObj + 1;
    const content = pageContent(pages[i]!);
    objects[pageObj] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
      `/Resources << /Font << /F1 ${fontObj} 0 R >> >> /Contents ${contentObj} 0 R >>`;
    objects[contentObj] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  }

  // Font: Type0 referencing the CID font.
  objects[fontObj] =
    `<< /Type /Font /Subtype /Type0 /BaseFont /STSong-Light /Encoding /UniGB-UCS2-H ` +
    `/DescendantFonts [${cidFontObj} 0 R] >>`;
  // CIDFont.
  objects[cidFontObj] =
    `<< /Type /Font /Subtype /CIDFontType0 /BaseFont /STSong-Light ` +
    `/CIDSystemInfo << /Registry (Adobe) /Ordering (GB1) /Supplement 4 >> ` +
    `/FontDescriptor ${descriptorObj} 0 R /DW 1000 >>`;
  // Font descriptor.
  objects[descriptorObj] =
    `<< /Type /FontDescriptor /FontName /STSong-Light /Flags 6 ` +
    `/FontBBox [-25 -254 1000 880] /ItalicAngle 0 /Ascent 880 /Descent -120 /CapHeight 880 /StemV 80 >>`;

  return assemble(objects);
}

/** Joins the object bodies into a complete PDF with an xref table. */
function assemble(objects: string[]): Uint8Array {
  const encoder = new TextEncoder();
  const parts: string[] = ['%PDF-1.4\n'];
  const offsets: number[] = [];

  for (let i = 1; i < objects.length; i++) {
    offsets[i] = byteLength(parts);
    parts.push(`${i} 0 obj\n${objects[i]}\nendobj\n`);
  }

  const xrefOffset = byteLength(parts);
  const count = objects.length;
  let xref = `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let i = 1; i < count; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  parts.push(xref);
  parts.push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  return encoder.encode(parts.join(''));
}

/** Total byte length of the string parts so far (each part is ASCII, so length == bytes). */
function byteLength(parts: string[]): number {
  let n = 0;
  for (const p of parts) n += p.length;
  return n;
}
