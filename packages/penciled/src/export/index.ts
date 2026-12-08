import type { Annotation } from '../engine/types.ts';
import { toEpub } from './epub.ts';
import { filterByRange } from './filter.ts';
import { toHtml } from './html.ts';
import { toMarkdown } from './markdown.ts';
import { toPdf } from './pdf.ts';
import { toTxt } from './txt.ts';
import type { ExportFormat, ExportOptions, ExportResult } from './types.ts';

export { toEpub } from './epub.ts';
export { filterByDay, filterByRange, groupByDay } from './filter.ts';
export { toHtml } from './html.ts';
export { toMarkdown } from './markdown.ts';
export { toPdf } from './pdf.ts';
export { toTxt } from './txt.ts';
export type { ExportFormat, ExportOptions, ExportRange, ExportResult } from './types.ts';

const EXT: Record<ExportFormat, string> = {
  markdown: 'md',
  epub: 'epub',
  txt: 'txt',
  pdf: 'pdf',
  html: 'html',
};

const MIME: Record<ExportFormat, string> = {
  markdown: 'text/markdown',
  epub: 'application/epub+zip',
  txt: 'text/plain',
  pdf: 'application/pdf',
  html: 'text/html',
};

/**
 * Exports annotations to the requested format. When `from`/`to` are given, only annotations
 * created within that range are included, so a single call exports everything from a day or a
 * custom period at once. The result carries the content, a suggested filename, its MIME type and
 * the number of annotations included.
 */
export function exportAnnotations(annotations: Annotation[], options: ExportOptions): ExportResult {
  const included = filterByRange(annotations, options);
  const { format } = options;
  const base =
    options.title?.replace(/[^\w一-鿿-]+/g, '_').replace(/^_+|_+$/g, '') || 'annotations';
  const filename = `${base}.${EXT[format]}`;

  let data: string | Uint8Array;
  switch (format) {
    case 'markdown':
      data = toMarkdown(included, options);
      break;
    case 'epub':
      data = toEpub(included, options);
      break;
    case 'txt':
      data = toTxt(included, options);
      break;
    case 'pdf':
      data = toPdf(included, options);
      break;
    case 'html':
      data = toHtml(included, options);
      break;
  }

  return { format, data, filename, mimeType: MIME[format], count: included.length };
}
